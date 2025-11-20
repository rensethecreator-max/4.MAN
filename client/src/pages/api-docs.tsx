import { useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Copy, Check } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

export default function ApiDocsPage() {
  const { toast } = useToast();
  const [copiedCode, setCopiedCode] = useState<string | null>(null);

  const copyCode = (code: string, id: string) => {
    navigator.clipboard.writeText(code);
    setCopiedCode(id);
    toast({ title: "Copied to clipboard" });
    setTimeout(() => setCopiedCode(null), 2000);
  };

  return (
    <div className="container mx-auto p-6 space-y-8" data-testid="page-api-docs">
      <div>
        <h1 className="text-3xl font-bold mb-2" data-testid="heading-api-docs">
          API Documentation
        </h1>
        <p className="text-muted-foreground text-lg" data-testid="text-description">
          External API for 4 Minute SEO integration - create campaigns, publish content, and track job status
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Overview</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <p>
            The 4.MAN External API provides programmatic access to create campaigns, add content, and monitor publishing jobs.
            This API is designed for integration with content generation systems like 4 Minute SEO.
          </p>
          <div className="bg-muted p-4 rounded-md">
            <p className="font-semibold mb-2">Base URL</p>
            <code className="text-sm">https://your-4man-instance.replit.app/api/external</code>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Authentication</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <p>
            All API requests require an API key passed in the <code>X-API-Key</code> header.
          </p>
          
          <div className="space-y-2">
            <p className="font-semibold">Obtaining an API Key</p>
            <ol className="list-decimal list-inside space-y-1 text-sm">
              <li>Navigate to the API Keys page in the admin dashboard</li>
              <li>Click "Create API Key"</li>
              <li>Set a name and expiration date</li>
              <li>Copy the generated key (it won't be shown again)</li>
            </ol>
          </div>

          <div className="bg-muted p-4 rounded-md space-y-2">
            <p className="font-semibold text-sm">Example Header</p>
            <code className="text-sm block">X-API-Key: 4man_your_api_key_here</code>
          </div>

          <div className="bg-amber-50 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-900 p-4 rounded-md">
            <p className="text-sm font-semibold text-amber-900 dark:text-amber-100 mb-1">Security Note</p>
            <p className="text-sm text-amber-800 dark:text-amber-200">
              Keep your API keys secure. Never commit them to version control or expose them in client-side code.
            </p>
          </div>
        </CardContent>
      </Card>

      <div className="space-y-6">
        <h2 className="text-2xl font-bold">Endpoints</h2>

        <EndpointCard
          method="POST"
          path="/api/external/campaigns"
          title="Create Campaign with Content"
          description="Create a new campaign with bulk content items and optionally auto-publish them"
          requestExample={{
            name: "SEO Campaign 2024",
            targetUrl: "https://example.com",
            externalId: "seo-campaign-123",
            contentItems: [
              {
                title: "10 SEO Tips for 2024",
                content: "<h1>10 SEO Tips</h1><p>Content here...</p>",
                slug: "seo-tips-2024"
              },
              {
                title: "Link Building Strategies",
                content: "<h1>Link Building</h1><p>More content...</p>",
                slug: "link-building"
              }
            ],
            autoPublish: true
          }}
          responseExample={{
            campaign: {
              id: "clx1a2b3c",
              name: "SEO Campaign 2024",
              externalId: "seo-campaign-123",
              status: "running",
              totalItems: 2,
              completedItems: 0,
              createdAt: "2024-01-15T10:30:00Z"
            },
            contentItems: [
              {
                id: "clx4d5e6f",
                campaignId: "clx1a2b3c",
                title: "10 SEO Tips for 2024",
                content: "<h1>10 SEO Tips</h1>...",
                slug: "seo-tips-2024",
                createdAt: "2024-01-15T10:30:01Z"
              }
            ],
            jobs: [
              {
                id: "clx7g8h9i",
                contentItemId: "clx4d5e6f",
                engineId: "clx0a1b2c",
                status: "queued",
                createdAt: "2024-01-15T10:30:02Z"
              }
            ]
          }}
          curlExample={`curl -X POST https://your-4man-instance.replit.app/api/external/campaigns \\
  -H "Content-Type: application/json" \\
  -H "X-API-Key: 4man_your_api_key_here" \\
  -d '{
    "name": "SEO Campaign 2024",
    "targetUrl": "https://example.com",
    "externalId": "seo-campaign-123",
    "contentItems": [
      {
        "title": "10 SEO Tips for 2024",
        "content": "<h1>10 SEO Tips</h1><p>Content here...</p>",
        "slug": "seo-tips-2024"
      }
    ],
    "autoPublish": true
  }'`}
          jsExample={`const response = await fetch('https://your-4man-instance.replit.app/api/external/campaigns', {
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
    'X-API-Key': '4man_your_api_key_here'
  },
  body: JSON.stringify({
    name: 'SEO Campaign 2024',
    targetUrl: 'https://example.com',
    externalId: 'seo-campaign-123',
    contentItems: [
      {
        title: '10 SEO Tips for 2024',
        content: '<h1>10 SEO Tips</h1><p>Content here...</p>',
        slug: 'seo-tips-2024'
      }
    ],
    autoPublish: true
  })
});

const data = await response.json();
console.log(data);`}
          pythonExample={`import requests

url = 'https://your-4man-instance.replit.app/api/external/campaigns'
headers = {
    'Content-Type': 'application/json',
    'X-API-Key': '4man_your_api_key_here'
}
payload = {
    'name': 'SEO Campaign 2024',
    'targetUrl': 'https://example.com',
    'externalId': 'seo-campaign-123',
    'contentItems': [
        {
            'title': '10 SEO Tips for 2024',
            'content': '<h1>10 SEO Tips</h1><p>Content here...</p>',
            'slug': 'seo-tips-2024'
        }
    ],
    'autoPublish': True
}

response = requests.post(url, json=payload, headers=headers)
data = response.json()
print(data)`}
          copyCode={copyCode}
          copiedCode={copiedCode}
        />

        <EndpointCard
          method="POST"
          path="/api/external/campaigns/:id/content"
          title="Add Content to Campaign"
          description="Add additional content items to an existing campaign"
          requestExample={{
            contentItems: [
              {
                title: "Advanced SEO Techniques",
                content: "<h1>Advanced SEO</h1><p>Deep dive content...</p>",
                slug: "advanced-seo"
              }
            ]
          }}
          responseExample={{
            contentItems: [
              {
                id: "clxj1k2l3",
                campaignId: "clx1a2b3c",
                title: "Advanced SEO Techniques",
                content: "<h1>Advanced SEO</h1>...",
                slug: "advanced-seo",
                createdAt: "2024-01-15T11:00:00Z"
              }
            ],
            jobs: []
          }}
          curlExample={`curl -X POST https://your-4man-instance.replit.app/api/external/campaigns/clx1a2b3c/content \\
  -H "Content-Type: application/json" \\
  -H "X-API-Key: 4man_your_api_key_here" \\
  -d '{
    "contentItems": [
      {
        "title": "Advanced SEO Techniques",
        "content": "<h1>Advanced SEO</h1><p>Deep dive...</p>",
        "slug": "advanced-seo"
      }
    ]
  }'`}
          jsExample={`const campaignId = 'clx1a2b3c';
const response = await fetch(\`https://your-4man-instance.replit.app/api/external/campaigns/\${campaignId}/content\`, {
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
    'X-API-Key': '4man_your_api_key_here'
  },
  body: JSON.stringify({
    contentItems: [
      {
        title: 'Advanced SEO Techniques',
        content: '<h1>Advanced SEO</h1><p>Deep dive...</p>',
        slug: 'advanced-seo'
      }
    ]
  })
});

const data = await response.json();`}
          pythonExample={`campaign_id = 'clx1a2b3c'
url = f'https://your-4man-instance.replit.app/api/external/campaigns/{campaign_id}/content'
headers = {
    'Content-Type': 'application/json',
    'X-API-Key': '4man_your_api_key_here'
}
payload = {
    'contentItems': [
        {
            'title': 'Advanced SEO Techniques',
            'content': '<h1>Advanced SEO</h1><p>Deep dive...</p>',
            'slug': 'advanced-seo'
        }
    ]
}

response = requests.post(url, json=payload, headers=headers)
data = response.json()`}
          copyCode={copyCode}
          copiedCode={copiedCode}
        />

        <EndpointCard
          method="GET"
          path="/api/external/campaigns/:id/status"
          title="Get Campaign Status"
          description="Retrieve campaign progress, statistics, and recent job details"
          requestExample={null}
          responseExample={{
            campaign: {
              id: "clx1a2b3c",
              name: "SEO Campaign 2024",
              status: "running",
              totalItems: 3,
              completedItems: 2,
              failedItems: 0,
              createdAt: "2024-01-15T10:30:00Z"
            },
            stats: {
              totalJobs: 6,
              successJobs: 4,
              failedJobs: 0,
              queuedJobs: 2,
              successRate: 100
            },
            recentJobs: [
              {
                job: {
                  id: "clx7g8h9i",
                  status: "success",
                  publishedUrl: "https://example.com/post/123",
                  completedAt: "2024-01-15T10:35:00Z"
                },
                content: {
                  title: "10 SEO Tips for 2024",
                  content: "<h1>10 SEO Tips</h1>..."
                },
                engine: {
                  id: "clx0a1b2c",
                  type: "wordpress",
                  name: "Production WP"
                }
              }
            ]
          }}
          curlExample={`curl -X GET https://your-4man-instance.replit.app/api/external/campaigns/clx1a2b3c/status \\
  -H "X-API-Key: 4man_your_api_key_here"`}
          jsExample={`const campaignId = 'clx1a2b3c';
const response = await fetch(\`https://your-4man-instance.replit.app/api/external/campaigns/\${campaignId}/status\`, {
  headers: {
    'X-API-Key': '4man_your_api_key_here'
  }
});

const data = await response.json();
console.log('Campaign Status:', data.campaign.status);
console.log('Success Rate:', data.stats.successRate);`}
          pythonExample={`campaign_id = 'clx1a2b3c'
url = f'https://your-4man-instance.replit.app/api/external/campaigns/{campaign_id}/status'
headers = {'X-API-Key': '4man_your_api_key_here'}

response = requests.get(url, headers=headers)
data = response.json()
print(f"Status: {data['campaign']['status']}")
print(f"Success Rate: {data['stats']['successRate']}%")`}
          copyCode={copyCode}
          copiedCode={copiedCode}
        />

        <EndpointCard
          method="GET"
          path="/api/external/jobs/:id"
          title="Get Job Details"
          description="Retrieve individual job status and published URL"
          requestExample={null}
          responseExample={{
            job: {
              id: "clx7g8h9i",
              contentItemId: "clx4d5e6f",
              engineId: "clx0a1b2c",
              status: "success",
              publishedUrl: "https://example.com/post/123",
              completedAt: "2024-01-15T10:35:00Z"
            },
            content: {
              id: "clx4d5e6f",
              campaignId: "clx1a2b3c",
              title: "10 SEO Tips for 2024",
              content: "<h1>10 SEO Tips</h1>...",
              slug: "seo-tips-2024"
            },
            engine: {
              id: "clx0a1b2c",
              type: "wordpress",
              name: "Production WP",
              isActive: true
            }
          }}
          curlExample={`curl -X GET https://your-4man-instance.replit.app/api/external/jobs/clx7g8h9i \\
  -H "X-API-Key: 4man_your_api_key_here"`}
          jsExample={`const jobId = 'clx7g8h9i';
const response = await fetch(\`https://your-4man-instance.replit.app/api/external/jobs/\${jobId}\`, {
  headers: {
    'X-API-Key': '4man_your_api_key_here'
  }
});

const data = await response.json();
if (data.job.status === 'success') {
  console.log('Published URL:', data.job.publishedUrl);
}`}
          pythonExample={`job_id = 'clx7g8h9i'
url = f'https://your-4man-instance.replit.app/api/external/jobs/{job_id}'
headers = {'X-API-Key': '4man_your_api_key_here'}

response = requests.get(url, headers=headers)
data = response.json()
if data['job']['status'] == 'success':
    print(f"Published URL: {data['job']['publishedUrl']}")`}
          copyCode={copyCode}
          copiedCode={copiedCode}
        />
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Error Responses</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <p>The API uses standard HTTP status codes to indicate success or failure.</p>
          
          <div className="space-y-3">
            <div className="border-l-4 border-green-500 pl-4">
              <p className="font-semibold">200 OK</p>
              <p className="text-sm text-muted-foreground">Request successful</p>
            </div>
            
            <div className="border-l-4 border-blue-500 pl-4">
              <p className="font-semibold">201 Created</p>
              <p className="text-sm text-muted-foreground">Resource created successfully</p>
            </div>
            
            <div className="border-l-4 border-yellow-500 pl-4">
              <p className="font-semibold">400 Bad Request</p>
              <p className="text-sm text-muted-foreground">Invalid request data (validation error)</p>
            </div>
            
            <div className="border-l-4 border-orange-500 pl-4">
              <p className="font-semibold">401 Unauthorized</p>
              <p className="text-sm text-muted-foreground">Missing or invalid API key</p>
            </div>
            
            <div className="border-l-4 border-red-500 pl-4">
              <p className="font-semibold">404 Not Found</p>
              <p className="text-sm text-muted-foreground">Resource not found</p>
            </div>
            
            <div className="border-l-4 border-red-700 pl-4">
              <p className="font-semibold">500 Internal Server Error</p>
              <p className="text-sm text-muted-foreground">Server error</p>
            </div>
          </div>

          <div className="bg-muted p-4 rounded-md">
            <p className="font-semibold text-sm mb-2">Example Error Response</p>
            <pre className="text-sm"><code>{JSON.stringify({ message: "Invalid API key or key has expired" }, null, 2)}</code></pre>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Rate Limits</CardTitle>
        </CardHeader>
        <CardContent>
          <p>API requests are not currently rate-limited, but this may change in the future. Monitor the response headers for rate limit information.</p>
        </CardContent>
      </Card>
    </div>
  );
}

interface EndpointCardProps {
  method: string;
  path: string;
  title: string;
  description: string;
  requestExample: any;
  responseExample: any;
  curlExample: string;
  jsExample: string;
  pythonExample: string;
  copyCode: (code: string, id: string) => void;
  copiedCode: string | null;
}

function EndpointCard({
  method,
  path,
  title,
  description,
  requestExample,
  responseExample,
  curlExample,
  jsExample,
  pythonExample,
  copyCode,
  copiedCode,
}: EndpointCardProps) {
  const methodColor = method === "GET" ? "bg-blue-500" : "bg-green-500";
  const endpointId = path.replace(/\//g, "-");

  return (
    <Card data-testid={`card-endpoint-${endpointId}`}>
      <CardHeader>
        <div className="flex items-center gap-3">
          <Badge className={`${methodColor} text-white`} data-testid={`badge-method-${method}`}>
            {method}
          </Badge>
          <code className="text-sm font-mono" data-testid={`text-path-${endpointId}`}>{path}</code>
        </div>
        <CardTitle className="mt-2" data-testid={`title-${endpointId}`}>{title}</CardTitle>
        <CardDescription data-testid={`description-${endpointId}`}>{description}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {requestExample && (
          <div>
            <p className="font-semibold mb-2">Request Body</p>
            <div className="bg-muted p-4 rounded-md relative">
              <Button
                size="sm"
                variant="ghost"
                className="absolute top-2 right-2"
                onClick={() => copyCode(JSON.stringify(requestExample, null, 2), `${endpointId}-request`)}
                data-testid={`button-copy-request-${endpointId}`}
              >
                {copiedCode === `${endpointId}-request` ? (
                  <Check className="w-4 h-4" />
                ) : (
                  <Copy className="w-4 h-4" />
                )}
              </Button>
              <pre className="text-sm overflow-x-auto">
                <code>{JSON.stringify(requestExample, null, 2)}</code>
              </pre>
            </div>
          </div>
        )}

        <div>
          <p className="font-semibold mb-2">Response</p>
          <div className="bg-muted p-4 rounded-md relative">
            <Button
              size="sm"
              variant="ghost"
              className="absolute top-2 right-2"
              onClick={() => copyCode(JSON.stringify(responseExample, null, 2), `${endpointId}-response`)}
              data-testid={`button-copy-response-${endpointId}`}
            >
              {copiedCode === `${endpointId}-response` ? (
                <Check className="w-4 h-4" />
              ) : (
                <Copy className="w-4 h-4" />
              )}
            </Button>
            <pre className="text-sm overflow-x-auto">
              <code>{JSON.stringify(responseExample, null, 2)}</code>
            </pre>
          </div>
        </div>

        <div>
          <p className="font-semibold mb-2">Code Examples</p>
          <Tabs defaultValue="curl" data-testid={`tabs-code-${endpointId}`}>
            <TabsList>
              <TabsTrigger value="curl" data-testid={`tab-curl-${endpointId}`}>cURL</TabsTrigger>
              <TabsTrigger value="js" data-testid={`tab-js-${endpointId}`}>JavaScript</TabsTrigger>
              <TabsTrigger value="python" data-testid={`tab-python-${endpointId}`}>Python</TabsTrigger>
            </TabsList>
            
            <TabsContent value="curl">
              <div className="bg-muted p-4 rounded-md relative">
                <Button
                  size="sm"
                  variant="ghost"
                  className="absolute top-2 right-2"
                  onClick={() => copyCode(curlExample, `${endpointId}-curl`)}
                  data-testid={`button-copy-curl-${endpointId}`}
                >
                  {copiedCode === `${endpointId}-curl` ? (
                    <Check className="w-4 h-4" />
                  ) : (
                    <Copy className="w-4 h-4" />
                  )}
                </Button>
                <pre className="text-sm overflow-x-auto">
                  <code>{curlExample}</code>
                </pre>
              </div>
            </TabsContent>
            
            <TabsContent value="js">
              <div className="bg-muted p-4 rounded-md relative">
                <Button
                  size="sm"
                  variant="ghost"
                  className="absolute top-2 right-2"
                  onClick={() => copyCode(jsExample, `${endpointId}-js`)}
                  data-testid={`button-copy-js-${endpointId}`}
                >
                  {copiedCode === `${endpointId}-js` ? (
                    <Check className="w-4 h-4" />
                  ) : (
                    <Copy className="w-4 h-4" />
                  )}
                </Button>
                <pre className="text-sm overflow-x-auto">
                  <code>{jsExample}</code>
                </pre>
              </div>
            </TabsContent>
            
            <TabsContent value="python">
              <div className="bg-muted p-4 rounded-md relative">
                <Button
                  size="sm"
                  variant="ghost"
                  className="absolute top-2 right-2"
                  onClick={() => copyCode(pythonExample, `${endpointId}-python`)}
                  data-testid={`button-copy-python-${endpointId}`}
                >
                  {copiedCode === `${endpointId}-python` ? (
                    <Check className="w-4 h-4" />
                  ) : (
                    <Copy className="w-4 h-4" />
                  )}
                </Button>
                <pre className="text-sm overflow-x-auto">
                  <code>{pythonExample}</code>
                </pre>
              </div>
            </TabsContent>
          </Tabs>
        </div>
      </CardContent>
    </Card>
  );
}
