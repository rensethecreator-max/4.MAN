import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { useToast } from "@/hooks/use-toast";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { Upload, FileJson, AlertCircle, CheckCircle2, XCircle, Loader2 } from "lucide-react";
import { Separator } from "@/components/ui/separator";
import { ScrollArea } from "@/components/ui/scroll-area";

interface BulkImportDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

interface ImportResult {
  created: number;
  failed: number;
  errors: string[];
  engines?: any[];
}

export function BulkImportDialog({ open, onOpenChange }: BulkImportDialogProps) {
  const { toast } = useToast();
  const [jsonInput, setJsonInput] = useState("");
  const [importResult, setImportResult] = useState<ImportResult | null>(null);
  const [validationError, setValidationError] = useState("");

  const exampleJson = `[
  {
    "name": "Telegraph Engine 1",
    "type": "telegraph",
    "isActive": true,
    "authJson": { "access_token": "abc123" },
    "rateLimitPerHour": 100,
    "maxDailyPosts": 1000
  },
  {
    "name": "WordPress Site 1",
    "type": "wordpress",
    "isActive": true,
    "authJson": {
      "siteUrl": "https://example.com",
      "username": "admin",
      "applicationPassword": "xyz123"
    },
    "rateLimitPerHour": 50,
    "maxDailyPosts": 500
  }
]`;

  const importMutation = useMutation({
    mutationFn: async (engines: any[]): Promise<ImportResult> => {
      const response = await apiRequest("POST", "/api/engines/bulk-import", engines);
      return response as unknown as ImportResult;
    },
    onSuccess: (data: ImportResult) => {
      queryClient.invalidateQueries({ queryKey: ["/api/engines"] });
      setImportResult(data);
      
      if (data.created > 0) {
        toast({
          title: "Import completed",
          description: `Successfully imported ${data.created} engine(s). ${data.failed > 0 ? `${data.failed} failed.` : ''}`,
        });
      } else {
        toast({
          title: "Import failed",
          description: "No engines were imported. Check errors below.",
          variant: "destructive",
        });
      }
    },
    onError: (error: Error) => {
      toast({
        title: "Import error",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (event) => {
        const content = event.target?.result as string;
        setJsonInput(content);
        setValidationError("");
        setImportResult(null);
      };
      reader.readAsText(file);
    }
  };

  const validateAndImport = () => {
    setValidationError("");
    setImportResult(null);

    try {
      const parsed = JSON.parse(jsonInput);
      
      if (!Array.isArray(parsed)) {
        setValidationError("JSON must be an array of engine objects");
        return;
      }

      if (parsed.length === 0) {
        setValidationError("Array cannot be empty");
        return;
      }

      if (parsed.length > 200) {
        setValidationError("Maximum 200 engines can be imported at once");
        return;
      }

      importMutation.mutate(parsed);
    } catch (error: any) {
      setValidationError(`Invalid JSON: ${error.message}`);
    }
  };

  const handleClose = () => {
    setJsonInput("");
    setImportResult(null);
    setValidationError("");
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="sm:max-w-[700px] max-h-[90vh]" data-testid="dialog-bulk-import">
        <DialogHeader>
          <DialogTitle>Import Engines</DialogTitle>
          <DialogDescription>
            Import multiple engines at once via JSON. Upload a file or paste JSON directly.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-6">
          {!importResult ? (
            <>
              {/* File Upload */}
              <div className="space-y-2">
                <Label htmlFor="file-upload">Upload JSON File</Label>
                <div className="flex items-center gap-3">
                  <Button
                    type="button"
                    variant="outline"
                    className="w-full"
                    onClick={() => document.getElementById('file-upload')?.click()}
                    data-testid="button-upload-file"
                  >
                    <Upload className="mr-2 h-4 w-4" />
                    Choose File
                  </Button>
                  <input
                    id="file-upload"
                    type="file"
                    accept=".json"
                    className="hidden"
                    onChange={handleFileUpload}
                    data-testid="input-file-upload"
                  />
                </div>
              </div>

              <div className="relative">
                <div className="absolute inset-0 flex items-center">
                  <span className="w-full border-t border-border" />
                </div>
                <div className="relative flex justify-center text-xs uppercase">
                  <span className="bg-card px-2 text-muted-foreground">Or paste JSON</span>
                </div>
              </div>

              {/* JSON Textarea */}
              <div className="space-y-2">
                <Label htmlFor="json-input">JSON Input</Label>
                <Textarea
                  id="json-input"
                  placeholder="Paste your JSON array here..."
                  value={jsonInput}
                  onChange={(e) => {
                    setJsonInput(e.target.value);
                    setValidationError("");
                  }}
                  className="font-mono text-xs min-h-[200px]"
                  data-testid="textarea-json-input"
                />
              </div>

              {/* Validation Error */}
              {validationError && (
                <Alert variant="destructive" data-testid="alert-validation-error">
                  <AlertCircle className="h-4 w-4" />
                  <AlertDescription>{validationError}</AlertDescription>
                </Alert>
              )}

              {/* Example Format */}
              <div className="space-y-2">
                <Label>Example Format</Label>
                <ScrollArea className="h-[200px] w-full rounded-md border border-border">
                  <pre className="p-4 text-xs font-mono">{exampleJson}</pre>
                </ScrollArea>
                <p className="text-xs text-muted-foreground">
                  Supported types: telegraph, wordpress, static_site, github_gist, paste_platform
                </p>
              </div>

              {/* Action Buttons */}
              <div className="flex justify-end gap-3 pt-4 border-t border-border">
                <Button 
                  type="button" 
                  variant="outline" 
                  onClick={handleClose}
                  data-testid="button-cancel"
                >
                  Cancel
                </Button>
                <Button 
                  onClick={validateAndImport}
                  disabled={!jsonInput || importMutation.isPending}
                  data-testid="button-import"
                >
                  {importMutation.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                  <FileJson className="mr-2 h-4 w-4" />
                  Import Engines
                </Button>
              </div>
            </>
          ) : (
            <>
              {/* Import Results */}
              <div className="space-y-4">
                <div className="grid gap-4 md:grid-cols-2">
                  <div className="flex items-center gap-3 p-4 rounded-md bg-status-online/10 border border-status-online/20">
                    <CheckCircle2 className="h-5 w-5 text-status-online" />
                    <div>
                      <p className="text-sm font-medium">Created</p>
                      <p className="text-2xl font-bold" data-testid="text-created-count">{importResult.created}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3 p-4 rounded-md bg-status-busy/10 border border-status-busy/20">
                    <XCircle className="h-5 w-5 text-status-busy" />
                    <div>
                      <p className="text-sm font-medium">Failed</p>
                      <p className="text-2xl font-bold" data-testid="text-failed-count">{importResult.failed}</p>
                    </div>
                  </div>
                </div>

                {importResult.errors.length > 0 && (
                  <div className="space-y-2">
                    <Label className="text-status-busy">Errors</Label>
                    <ScrollArea className="h-[200px] w-full rounded-md border border-status-busy/20 bg-status-busy/5">
                      <div className="p-4 space-y-2">
                        {importResult.errors.map((error, index) => (
                          <div key={index} className="text-sm font-mono" data-testid={`text-error-${index}`}>
                            {error}
                          </div>
                        ))}
                      </div>
                    </ScrollArea>
                  </div>
                )}

                <div className="flex justify-end gap-3 pt-4 border-t border-border">
                  <Button 
                    variant="outline"
                    onClick={() => {
                      setImportResult(null);
                      setJsonInput("");
                    }}
                    data-testid="button-import-more"
                  >
                    Import More
                  </Button>
                  <Button 
                    onClick={handleClose}
                    data-testid="button-close"
                  >
                    Close
                  </Button>
                </div>
              </div>
            </>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
