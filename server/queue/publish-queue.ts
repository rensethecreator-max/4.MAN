import { Queue, QueueEvents } from "bullmq";
import { getQueueConnection, getEventsConnection, QUEUE_CONFIG, isQueueEnabled, invalidateQueueCache } from "./config";

// Job data structure
export interface PublishJobData {
  jobId: string; // Database job ID
}

// Create lazy queue instances (only initialized when Redis is available)
let publishQueue: Queue<PublishJobData> | null = null;
let queueEvents: QueueEvents | null = null;

// Initialize queue if not already done (uses singleton connection)
async function initializeQueue(): Promise<Queue<PublishJobData>> {
  if (!publishQueue) {
    publishQueue = new Queue<PublishJobData>(QUEUE_CONFIG.QUEUE_NAME, {
      connection: getQueueConnection(),
      defaultJobOptions: QUEUE_CONFIG.JOB_OPTIONS,
    });
  }
  return publishQueue;
}

// Initialize queue events if not already done (uses singleton connection)
function initializeQueueEvents(): QueueEvents {
  if (!queueEvents) {
    queueEvents = new QueueEvents(QUEUE_CONFIG.QUEUE_NAME, {
      connection: getEventsConnection(),
    });

    // Event listeners - suppress error spam
    queueEvents.on("completed", ({ jobId, returnvalue }) => {
      console.log(`[Queue] Job ${jobId} completed:`, returnvalue);
    });

    queueEvents.on("failed", ({ jobId, failedReason }) => {
      console.error(`[Queue] Job ${jobId} failed:`, failedReason);
    });

    queueEvents.on("progress", ({ jobId, data }) => {
      console.log(`[Queue] Job ${jobId} progress:`, data);
    });

    queueEvents.on("active", ({ jobId }) => {
      console.log(`[Queue] Job ${jobId} is now active`);
    });

    // Suppress error event spam
    queueEvents.on("error", () => {});
  }
  return queueEvents;
}

// Export getter for queue
export async function getQueue(): Promise<Queue<PublishJobData> | null> {
  const enabled = await isQueueEnabled();
  if (!enabled) {
    return null;
  }
  return initializeQueue();
}

// Queue utility functions with async enablement checks
export async function enqueueJob(jobId: string, options?: { priority?: number; delay?: number }): Promise<{ success: boolean; manualProcessing?: boolean; error?: string }> {
  const enabled = await isQueueEnabled();
  if (!enabled) {
    console.warn(`[Queue] Job ${jobId} not enqueued - Redis unavailable, falling back to manual processing`);
    return { success: false, manualProcessing: true, error: "Queue system is disabled (Redis not available)" };
  }

  try {
    const queue = await initializeQueue();
    const job = await queue.add(
      "publish",
      { jobId },
      {
        jobId,
        priority: options?.priority,
        delay: options?.delay,
      }
    );
    console.log(`[Queue] Enqueued job ${jobId} (queue ID: ${job.id})`);
    return { success: true };
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : String(error);
    
    // Check if this is a "job already exists" error (benign - not a queue failure)
    if (errorMessage.includes("Job with ID") && errorMessage.includes("already exists")) {
      console.log(`[Queue] Job ${jobId} already enqueued (duplicate attempt ignored)`);
      return { success: true };
    }
    
    // Only treat connection/Redis errors as fatal
    console.warn(`[Queue] Job ${jobId} failed to enqueue - falling back to manual processing:`, errorMessage);
    invalidateQueueCache();
    
    // Disconnect to stop retries
    await closeQueue();
    
    return { success: false, manualProcessing: true, error: errorMessage };
  }
}

export async function enqueueMultipleJobs(jobIds: string[]): Promise<{ success: boolean; manualProcessing?: boolean; error?: string }> {
  const enabled = await isQueueEnabled();
  if (!enabled) {
    console.warn(`[Queue] ${jobIds.length} jobs not enqueued - Redis unavailable, falling back to manual processing`);
    return { success: false, manualProcessing: true, error: "Queue system is disabled (Redis not available)" };
  }

  try {
    const queue = await initializeQueue();
    const jobs = jobIds.map(jobId => ({
      name: "publish",
      data: { jobId },
      opts: { jobId },
    }));
    
    await queue.addBulk(jobs);
    console.log(`[Queue] Enqueued ${jobIds.length} jobs in bulk`);
    return { success: true };
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : String(error);
    
    // Check if this is a "job already exists" error (benign - not a queue failure)
    if (errorMessage.includes("Job with ID") && errorMessage.includes("already exists")) {
      console.log(`[Queue] Some jobs already enqueued (duplicate attempts ignored)`);
      return { success: true };
    }
    
    // Only treat connection/Redis errors as fatal
    console.warn(`[Queue] ${jobIds.length} jobs failed to enqueue - falling back to manual processing:`, errorMessage);
    invalidateQueueCache();
    
    // Disconnect to stop retries
    await closeQueue();
    
    return { success: false, manualProcessing: true, error: errorMessage };
  }
}

export async function getQueueStats() {
  const enabled = await isQueueEnabled();
  if (!enabled) {
    return {
      waiting: 0,
      active: 0,
      completed: 0,
      failed: 0,
      delayed: 0,
      paused: false,
      total: 0,
      enabled: false,
    };
  }

  try {
    const queue = await initializeQueue();
    const [waiting, active, completed, failed, delayed, paused] = await Promise.all([
      queue.getWaitingCount(),
      queue.getActiveCount(),
      queue.getCompletedCount(),
      queue.getFailedCount(),
      queue.getDelayedCount(),
      queue.isPaused(),
    ]);
    
    return {
      waiting,
      active,
      completed,
      failed,
      delayed,
      paused,
      total: waiting + active + completed + failed + delayed,
      enabled: true,
    };
  } catch (error) {
    console.error("[Queue] Failed to get queue stats:", error);
    throw error;
  }
}

export async function pauseQueue(): Promise<void> {
  const enabled = await isQueueEnabled();
  if (!enabled) {
    throw new Error("Queue system is disabled (Redis not available)");
  }

  try {
    const queue = await initializeQueue();
    await queue.pause();
    console.log("[Queue] Queue paused");
  } catch (error) {
    console.error("[Queue] Failed to pause queue:", error);
    throw error;
  }
}

export async function resumeQueue(): Promise<void> {
  const enabled = await isQueueEnabled();
  if (!enabled) {
    throw new Error("Queue system is disabled (Redis not available)");
  }

  try {
    const queue = await initializeQueue();
    await queue.resume();
    console.log("[Queue] Queue resumed");
  } catch (error) {
    console.error("[Queue] Failed to resume queue:", error);
    throw error;
  }
}

export async function clearQueue(): Promise<void> {
  const enabled = await isQueueEnabled();
  if (!enabled) {
    throw new Error("Queue system is disabled (Redis not available)");
  }

  try {
    const queue = await initializeQueue();
    await queue.drain();
    console.log("[Queue] Queue cleared");
  } catch (error) {
    console.error("[Queue] Failed to clear queue:", error);
    throw error;
  }
}

// Graceful shutdown
export async function closeQueue(): Promise<void> {
  const closePromises: Promise<void>[] = [];

  if (publishQueue) {
    closePromises.push(
      publishQueue.close().then(() => {
        console.log("[Queue] Publish queue closed");
        publishQueue = null;
      }).catch((error) => {
        console.error("[Queue] Error closing publish queue:", error);
        publishQueue = null;
      })
    );
  }

  if (queueEvents) {
    closePromises.push(
      queueEvents.close().then(() => {
        console.log("[Queue] Queue events closed");
        queueEvents = null;
      }).catch((error) => {
        console.error("[Queue] Error closing queue events:", error);
        queueEvents = null;
      })
    );
  }

  if (closePromises.length > 0) {
    await Promise.all(closePromises);
  }
}
