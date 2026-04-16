import { useEffect, useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/hooks/useAuth';
import { supabase } from '@/integrations/supabase/client';
import { Navbar } from '@/components/layout/Navbar';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { Label } from '@/components/ui/label';
import { useToast } from '@/hooks/use-toast';
import { 
  Upload, 
  FileCheck, 
  AlertCircle, 
  CheckCircle2, 
  Clock,
  X,
  Image,
  File,
  Loader2,
  ArrowLeft,
  Trash2,
  Briefcase,
  User,
  CreditCard,
} from 'lucide-react';

 type DocumentType = 'id_proof' | 'address_proof' | 'income_document' | 'bank_statement';
 type VerificationStatus = 'pending' | 'verified' | 'failed';
 type Profession = 'employee' | 'businessman';

 interface KYCDocument {
  id: string;
  document_type: DocumentType;
  file_name: string;
  verification_status: VerificationStatus;
  extracted_data: Record<string, string> | null;
  created_at: string;
  file_path: string;
}

const KYC_API_BASE_URL = import.meta.env.VITE_KYC_API_URL || 'http://localhost:4000';

const getIncomeDocumentDescription = (profession: Profession | null): string => {
  if (profession === 'businessman') {
    return 'Upload your tax returns (Form 16A, ITR, etc.)';
  } else if (profession === 'employee') {
    return 'Upload your salary slip';
  }
  return 'Please select your profession first';
};

const documentConfig = (profession: Profession | null): Record<DocumentType, { title: string; description: string; accept: string }> => ({
  id_proof: {
    title: 'ID Proof',
    description: 'Upload your Indian government-issued ID (PAN or Aadhaar). Random images will be rejected.',
    accept: 'image/*,.pdf',
  },
  address_proof: {
    title: 'Address Proof',
    description: 'Upload a rental / lease agreement or utility bill showing your address',
    accept: 'image/*,.pdf',
  },
  income_document: {
    title: 'Income Document',
    description: getIncomeDocumentDescription(profession),
    accept: 'image/*,.pdf',
  },
  bank_statement: {
    title: 'Bank Statement',
    description: 'Upload your bank statement (required for all applicants). Please upload a recent statement showing your account activity.',
    accept: 'image/*,.pdf',
  },
});

export default function KYCUpload() {
  const { user, loading: authLoading } = useAuth();
  const navigate = useNavigate();
  const { toast } = useToast();
  const [documents, setDocuments] = useState<KYCDocument[]>([]);
  const [uploading, setUploading] = useState<DocumentType | null>(null);
  const [deleting, setDeleting] = useState<DocumentType | null>(null);
  const [loading, setLoading] = useState(true);
  const [profession, setProfession] = useState<Profession | null>(null);
  const [savingProfession, setSavingProfession] = useState(false);

  useEffect(() => {
    if (!authLoading && !user) {
      navigate('/auth');
    }
  }, [user, authLoading, navigate]);

  const fetchDocuments = useCallback(async () => {
    if (!user) return;
    
    try {
      const { data, error } = await supabase
        .from('kyc_documents')
        .select('*')
        .order('created_at', { ascending: false });

      if (error) throw error;
      setDocuments(data as KYCDocument[]);
    } catch (error) {
      console.error('Error fetching documents:', error);
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    if (user) {
      fetchDocuments();
      fetchProfession();
    }
  }, [user, fetchDocuments]);

  const fetchProfession = useCallback(async () => {
    if (!user) return;
    
    try {
      const { data, error } = await supabase
        .from('financial_details')
        .select('employment_type')
        .eq('user_id', user.id)
        .single();

      if (error && error.code !== 'PGRST116') { // PGRST116 = no rows returned
        console.error('Error fetching profession:', error);
        return;
      }

      if (data?.employment_type) {
        // Map employment_type to profession
        if (data.employment_type === 'employee' || data.employment_type === 'salaried') {
          setProfession('employee');
        } else if (data.employment_type === 'businessman' || data.employment_type === 'self_employed') {
          setProfession('businessman');
        }
      }
    } catch (error) {
      console.error('Error fetching profession:', error);
    }
  }, [user]);

  const handleProfessionChange = async (value: Profession) => {
    if (!user) return;
    
    setSavingProfession(true);
    try {
      // Map profession to employment_type for database
      const employmentType = value === 'employee' ? 'employee' : 'self_employed';
      
      const { error } = await supabase
        .from('financial_details')
        .upsert({
          user_id: user.id,
          employment_type: employmentType,
          updated_at: new Date().toISOString(),
        }, {
          onConflict: 'user_id'
        });

      if (error) throw error;
      
      setProfession(value);
      
      toast({
        title: 'Profession saved',
        description: `Your profession has been set to ${value === 'employee' ? 'Employee' : 'Businessman'}.`,
      });
    } catch (error: any) {
      console.error('Error saving profession:', error);
      toast({
        title: 'Could not save profession',
        description: error.message || 'There was an error saving your profession. Please try again.',
        variant: 'destructive',
      });
    } finally {
      setSavingProfession(false);
    }
  };

  const handleUpload = async (docType: DocumentType, file: File) => {
    if (!user) return;

    // Security: Validate file size (10MB max)
    const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10MB
    if (file.size > MAX_FILE_SIZE) {
      toast({
        title: 'File too large',
        description: `File size exceeds ${MAX_FILE_SIZE / (1024 * 1024)}MB limit. Please upload a smaller file.`,
        variant: 'destructive',
      });
      return;
    }

    // Security: Validate file type
    const allowedTypes = ['image/jpeg', 'image/jpg', 'image/png', 'application/pdf'];
    if (!allowedTypes.includes(file.type)) {
      toast({
        title: 'Invalid file type',
        description: 'Only JPEG, PNG, and PDF files are allowed.',
        variant: 'destructive',
      });
      return;
    }

    setUploading(docType);

    try {
      // Security: Generate secure filename to prevent enumeration
      const fileExt = file.name.split('.').pop()?.toLowerCase();
      const timestamp = Date.now();
      const randomId = crypto.randomUUID?.() || Math.random().toString(36).substring(2, 15);
      const filePath = `${user.id}/${docType}_${timestamp}_${randomId}.${fileExt}`;

      // 1) Upload to Supabase storage with encryption at rest (handled by Supabase)
      const { error: uploadError } = await supabase.storage
        .from('documents')
        .upload(filePath, file, {
          cacheControl: '3600',
          upsert: false, // Don't allow overwriting existing files
        });

      if (uploadError) throw uploadError;

      // 2) Default values for verification result
      let verificationStatus: VerificationStatus = 'pending';
      let extractedData: Record<string, string> | null = null;
      let verificationNotes: string | null = null;

      // 3) For ID and address proof, call backend verification using OCR
      if (docType === 'id_proof' || docType === 'address_proof') {
        const formData = new FormData();
        formData.append('file', file);
        formData.append('document_type', docType);
        formData.append('user_id', user.id);

        const response = await fetch(`${KYC_API_BASE_URL}/kyc/verify`, {
          method: 'POST',
          body: formData,
        });

        if (!response.ok) {
          // Backend will send error_code for system issues – treat as hard error
          let errorCode = 'UNKNOWN_ERROR';
          let errorMessage = 'There was an error uploading or verifying your document. Please try again.';
          try {
            const errJson = await response.json();
            errorCode = errJson.error_code || errorCode;
            errorMessage = errJson.message || errorMessage;
          } catch {
            // ignore parse error
          }
        
          if (errorCode === 'OCR_SERVICE_UNAVAILABLE') {
            throw new Error('OCR_SERVICE_UNAVAILABLE');
          }
                
          if (errorCode === 'MISSING_OCRSPACE_API_KEY') {
            throw new Error('OCR service not properly configured. Please contact support.');
          }
                
          if (errorCode === 'OCR_SERVICE_ERROR') {
            throw new Error('OCR service encountered an error. Please try again later.');
          }
        
          // For other errors, use the message from the backend
          throw new Error(errorMessage);
        }

        const result = await response.json();
        // result: { status, reason_code, extractedData, notes, docHash }
        verificationStatus =
          result.status === 'verified' || result.status === 'failed'
            ? result.status
            : 'failed';
        extractedData = result.extractedData ?? null;
        verificationNotes = result.notes ?? result.reason_code ?? null;
      } else if (docType === 'income_document') {
        // Income documents: call dedicated income verification endpoint
        const formData = new FormData();
        formData.append('file', file);
        formData.append('user_id', user.id);
        // Include profession/employment type in the verification request
        if (profession) {
          formData.append('employment_type', profession === 'employee' ? 'employee' : 'self_employed');
        }

        const response = await fetch(`${KYC_API_BASE_URL}/income/verify`, {
          method: 'POST',
          body: formData,
        });

        if (!response.ok) {
          let errorCode = 'UNKNOWN_ERROR';
          let errorMessage = 'There was an error uploading or verifying your document. Please try again.';
          try {
            const errJson = await response.json();
            errorCode = errJson.error_code || errorCode;
            errorMessage = errJson.message || errorMessage;
          } catch {
            // ignore parse error
          }
        
          if (errorCode === 'INCOME_SERVICE_UNAVAILABLE') {
            throw new Error('INCOME_SERVICE_UNAVAILABLE');
          }
                
          if (errorCode === 'MISSING_OCRSPACE_API_KEY') {
            throw new Error('OCR service not properly configured. Please contact support.');
          }
                
          if (errorCode === 'OCR_SERVICE_ERROR') {
            throw new Error('OCR service encountered an error. Please try again later.');
          }
        
          // For other errors, use the message from the backend
          throw new Error(errorMessage);
        }

        const result = await response.json();
        verificationStatus =
          result.status === 'verified' || result.status === 'failed'
            ? result.status
            : 'failed';
        extractedData = result.extractedData ?? null;
        verificationNotes = result.notes ?? result.reason_code ?? null;
      } else if (docType === 'bank_statement') {
        // Bank statements: call income verification endpoint (same logic as income documents)
        const formData = new FormData();
        formData.append('file', file);
        formData.append('user_id', user.id);
        // Include profession/employment type in the verification request
        if (profession) {
          formData.append('employment_type', profession === 'employee' ? 'employee' : 'self_employed');
        }

        const response = await fetch(`${KYC_API_BASE_URL}/income/verify`, {
          method: 'POST',
          body: formData,
        });

        if (!response.ok) {
          let errorCode = 'UNKNOWN_ERROR';
          let errorMessage = 'There was an error uploading or verifying your document. Please try again.';
          try {
            const errJson = await response.json();
            errorCode = errJson.error_code || errorCode;
            errorMessage = errJson.message || errorMessage;
          } catch {
            // ignore parse error
          }
        
          if (errorCode === 'INCOME_SERVICE_UNAVAILABLE') {
            throw new Error('INCOME_SERVICE_UNAVAILABLE');
          }
                
          if (errorCode === 'MISSING_OCRSPACE_API_KEY') {
            throw new Error('OCR service not properly configured. Please contact support.');
          }
                
          if (errorCode === 'OCR_SERVICE_ERROR') {
            throw new Error('OCR service encountered an error. Please try again later.');
          }
        
          // For other errors, use the message from the backend
          throw new Error(errorMessage);
        }

        const result = await response.json();
        verificationStatus =
          result.status === 'verified' || result.status === 'failed'
            ? result.status
            : 'failed';
        extractedData = result.extractedData ?? null;
        verificationNotes = result.notes ?? result.reason_code ?? null;
      } else {
        // Other docs: keep pending for now
        verificationStatus = 'pending';
        extractedData = null;
        verificationNotes = 'Verification pending for this document type.';
      }

      // 4) Save document record in Supabase
      // Note: For bank_statement, we store it as 'income_document' type in DB
      // since the enum doesn't have bank_statement yet. We'll track it via extracted_data.
      const dbDocumentType = docType === 'bank_statement' ? 'income_document' : docType;
      const dbExtractedData = docType === 'bank_statement' 
        ? { ...extractedData, document_subtype: 'bank_statement' }
        : extractedData;
      
      const { error: dbError } = await supabase.from('kyc_documents').insert({
        user_id: user.id,
        document_type: dbDocumentType,
        file_path: filePath,
        file_name: file.name,
        extracted_data: dbExtractedData,
        verification_status: verificationStatus,
        verification_notes: verificationNotes,
      });

      if (dbError) throw dbError;

      // 5) User feedback
      toast({
        title: 'Document uploaded',
        description:
          verificationStatus === 'verified'
            ? docType === 'id_proof'
              ? 'Your ID has been verified as a valid Indian government ID.'
              : 'Your address proof has been verified as a valid rental / lease agreement.'
            : verificationStatus === 'failed'
            ? docType === 'id_proof'
              ? 'Verification failed. Please upload a valid Indian government-issued ID (PAN or Aadhaar).'
              : 'Verification failed. Please upload a clear rental agreement or utility bill showing your address.'
            : 'Your document has been uploaded and is pending verification.',
      });

      fetchDocuments();
    } catch (error: any) {
      console.error('Upload error:', error);

      let description =
        'There was an error uploading or verifying your document. Please try again.';

      if (error?.message === 'OCR_SERVICE_UNAVAILABLE') {
        description =
          'Our KYC verification service (OCR) is temporarily unavailable. Please try again in a few minutes.';
      } else if (error?.message === 'OCR service not properly configured. Please contact support.') {
        description = 'OCR service not properly configured. Please contact support.';
      } else if (error?.message === 'OCR service encountered an error. Please try again later.') {
        description = 'OCR service encountered an error. Please try again later.';
      } else if (error?.message) {
        description = error.message;
      }

      toast({
        title: 'Upload failed',
        description,
        variant: 'destructive',
      });
    } finally {
      setUploading(null);
    }
  };

  const handleDelete = async (doc: KYCDocument) => {
    if (!user) return;

    // Confirm deletion
    const confirmed = window.confirm('Are you sure you want to delete this document? This action cannot be undone.');
    if (!confirmed) return;

    setDeleting(doc.document_type);
    try {
      // Security: Securely delete file from storage first
      if (doc.file_path && doc.file_path.trim() !== '') {
        const { error: deleteError } = await supabase.storage
          .from('documents')
          .remove([doc.file_path]);

        if (deleteError) {
          console.error('File deletion error:', deleteError);
          // Continue with DB deletion even if file deletion fails
        }
      }

      // Then remove database record (Supabase RLS ensures user can only delete their own documents)
      const { error } = await supabase
        .from('kyc_documents')
        .delete()
        .eq('id', doc.id)
        .eq('user_id', user.id); // Ensure user can only delete their own documents

      if (error) throw error;

      toast({
        title: 'Document removed',
        description: 'The document has been permanently deleted from our secure storage.',
      });

      fetchDocuments();
    } catch (error: any) {
      console.error('Delete error:', error);
      toast({
        title: 'Could not remove document',
        description: error.message || 'There was an error removing this document. Please try again.',
        variant: 'destructive',
      });
    } finally {
      setDeleting(null);
    }
  };

  const getStatusBadge = (status: VerificationStatus) => {
    const config: Record<VerificationStatus, { label: string; variant: 'default' | 'secondary' | 'destructive'; icon: React.ComponentType<{ className?: string }> }> = {
      pending: { label: 'Pending', variant: 'secondary', icon: Clock },
      verified: { label: 'Verified', variant: 'default', icon: CheckCircle2 },
      failed: { label: 'Failed', variant: 'destructive', icon: AlertCircle },
    };

    const { label, variant, icon: Icon } = config[status];

    return (
      <Badge variant={variant} className="flex items-center gap-1">
        <Icon className="w-3 h-3" />
        {label}
      </Badge>
    );
  };

  const getDocumentForType = (type: DocumentType) => {
    if (type === 'bank_statement') {
      // Bank statements are stored as 'income_document' in DB with document_subtype
      return documents.find(
        (d) =>
          d.document_type === 'income_document' &&
          d.extracted_data &&
          (d.extracted_data as Record<string, any>).document_subtype === 'bank_statement' &&
          d.file_name &&
          d.file_name.trim() !== ''
      );
    }
    // For income_document, exclude bank statements
    if (type === 'income_document') {
      return documents.find(
        (d) =>
          d.document_type === type &&
          (!d.extracted_data || (d.extracted_data as Record<string, any>).document_subtype !== 'bank_statement') &&
          d.file_name &&
          d.file_name.trim() !== ''
      );
    }
    return documents.find(
      (d) =>
        d.document_type === type &&
        d.file_name &&
        d.file_name.trim() !== ''
    );
  };

  if (authLoading || loading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-accent" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <Navbar />
      
      <main className="pt-24 pb-12 px-4">
        <div className="container mx-auto max-w-4xl">
          <Button 
            variant="ghost" 
            className="mb-6" 
            onClick={() => navigate('/dashboard')}
          >
            <ArrowLeft className="w-4 h-4 mr-2" />
            Back to Dashboard
          </Button>

          <div className="mb-8">
            <h1 className="text-3xl font-display font-bold mb-2">KYC Verification</h1>
            <p className="text-muted-foreground">
              Upload your documents to verify your identity. All documents are processed securely.
            </p>
          </div>

          <div className="space-y-6">
            {(Object.keys(documentConfig(profession)) as DocumentType[]).map((docType) => {
              const config = documentConfig(profession)[docType];
              const existingDoc = getDocumentForType(docType);
              
              // Show profession selector for income_document when no document exists
              const showProfessionSelector = docType === 'income_document' && !existingDoc;
              
              // Don't show bank statement until profession is selected or if bank statement already exists
              if (docType === 'bank_statement' && !profession && !existingDoc) {
                return null;
              }

              return (
                <Card key={docType} className="border-border hover:border-accent/50 transition-colors">
                  <CardHeader>
                    <div className="flex items-start justify-between">
                      <div>
                        <CardTitle className="text-lg">{config.title}</CardTitle>
                        <CardDescription>{config.description}</CardDescription>
                      </div>
                      {existingDoc && getStatusBadge(existingDoc.verification_status)}
                    </div>
                  </CardHeader>
                  <CardContent>
                    {showProfessionSelector ? (
                      <div className="space-y-4">
                        <div className="space-y-3">
                          <Label className="text-base font-medium">Select Your Profession *</Label>
                          <p className="text-sm text-muted-foreground">
                            Please select your profession to proceed with income document upload
                          </p>
                          <RadioGroup
                            value={profession || undefined}
                            onValueChange={(value) => handleProfessionChange(value as Profession)}
                            className="flex gap-6"
                          >
                            <div className="flex items-center space-x-2">
                              <RadioGroupItem value="employee" id="employee" disabled={savingProfession} />
                              <Label
                                htmlFor="employee"
                                className="flex items-center gap-2 cursor-pointer font-normal"
                              >
                                <User className="w-4 h-4" />
                                Employee
                              </Label>
                            </div>
                            <div className="flex items-center space-x-2">
                              <RadioGroupItem value="businessman" id="businessman" disabled={savingProfession} />
                              <Label
                                htmlFor="businessman"
                                className="flex items-center gap-2 cursor-pointer font-normal"
                              >
                                <Briefcase className="w-4 h-4" />
                                Businessman
                              </Label>
                            </div>
                          </RadioGroup>
                        </div>
                        
                        {profession && (
                          <div className="mt-4 pt-4 border-t border-border">
                            <label className="block cursor-pointer">
                              <div className="border-2 border-dashed border-border hover:border-accent/50 rounded-xl p-8 text-center transition-colors">
                                {uploading === docType ? (
                                  <div className="flex flex-col items-center">
                                    <Loader2 className="w-10 h-10 text-accent animate-spin mb-3" />
                                    <p className="font-medium">Uploading...</p>
                                  </div>
                                ) : (
                                  <>
                                    <Upload className="w-10 h-10 text-muted-foreground mx-auto mb-3" />
                                    <p className="font-medium mb-1">Click to upload</p>
                                    <p className="text-sm text-muted-foreground">
                                      {profession === 'employee' 
                                        ? 'Upload your salary slip (PNG, JPG or PDF - max 10MB)'
                                        : 'Upload your tax returns (PNG, JPG or PDF - max 10MB)'}
                                    </p>
                                  </>
                                )}
                              </div>
                              <input
                                type="file"
                                className="hidden"
                                accept={config.accept}
                                onChange={(e) => {
                                  const file = e.target.files?.[0];
                                  if (file) {
                                    // Client-side validation before upload
                                    const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10MB
                                    if (file.size > MAX_FILE_SIZE) {
                                      toast({
                                        title: 'File too large',
                                        description: `File size exceeds ${MAX_FILE_SIZE / (1024 * 1024)}MB limit.`,
                                        variant: 'destructive',
                                      });
                                      return;
                                    }
                                    handleUpload(docType, file);
                                  }
                                }}
                                disabled={uploading !== null || !profession}
                              />
                            </label>
                          </div>
                        )}
                      </div>
                    ) : existingDoc ? (
                      <div className="space-y-4">
                        {docType === 'income_document' && profession && (
                          <div className="flex items-center gap-2 text-sm text-muted-foreground mb-2">
                            {profession === 'employee' ? (
                              <>
                                <User className="w-4 h-4" />
                                <span>Profession: Employee (Salary Slip)</span>
                              </>
                            ) : (
                              <>
                                <Briefcase className="w-4 h-4" />
                                <span>Profession: Businessman (Tax Returns)</span>
                              </>
                            )}
                          </div>
                        )}
                        <div className="flex items-center gap-3 p-4 rounded-xl bg-secondary/30 border border-border">
                          {existingDoc.file_name.endsWith('.pdf') ? (
                            <File className="w-10 h-10 text-accent" />
                          ) : (
                            <Image className="w-10 h-10 text-accent" />
                          )}
                          <div className="flex-1">
                            <p className="font-medium break-all">{existingDoc.file_name}</p>
                            <p className="text-sm text-muted-foreground">
                              Uploaded {new Date(existingDoc.created_at).toLocaleDateString()}
                            </p>
                          </div>
                          <Button
                            variant="outline"
                            size="icon"
                            className="shrink-0"
                            disabled={deleting === docType}
                            onClick={() => handleDelete(existingDoc)}
                          >
                            {deleting === docType ? (
                              <Loader2 className="w-4 h-4 animate-spin" />
                            ) : (
                              <Trash2 className="w-4 h-4" />
                            )}
                          </Button>
                        </div>

                        {existingDoc.extracted_data && existingDoc.verification_status === 'verified' && (
                          <div className="p-4 rounded-xl bg-accent/5 border border-accent/20">
                            <h4 className="font-medium mb-2 flex items-center gap-2">
                              <FileCheck className="w-4 h-4 text-accent" />
                              Extracted Information
                            </h4>
                            <div className="grid grid-cols-2 gap-2 text-sm">
                              {Object.entries(existingDoc.extracted_data).map(([key, value]) => (
                                <div key={key}>
                                  <span className="text-muted-foreground capitalize">
                                    {key.replace(/_/g, ' ')}:
                                  </span>{' '}
                                  <span className="font-medium">{value}</span>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}

                        {existingDoc.verification_status === 'failed' && (
                          <>
                            <div className="flex items-center gap-2 text-destructive text-sm">
                              <X className="w-4 h-4" />
                              Verification failed. Please upload a valid Indian government ID.
                            </div>
                            <label className="block cursor-pointer mt-3">
                              <div className="border-2 border-dashed border-border hover:border-accent/50 rounded-xl p-6 text-center transition-colors bg-background/60">
                                {uploading === docType ? (
                                  <div className="flex flex-col items-center">
                                    <Loader2 className="w-8 h-8 text-accent animate-spin mb-2" />
                                    <p className="font-medium">Re-uploading...</p>
                                  </div>
                                ) : (
                                  <>
                                    <Upload className="w-8 h-8 text-muted-foreground mx-auto mb-2" />
                                    <p className="font-medium mb-1">Click to upload a new ID</p>
                                    <p className="text-xs text-muted-foreground">
                                      Only Indian government IDs (PAN / Aadhaar) will be accepted.
                                    </p>
                                  </>
                                )}
                              </div>
                              <input
                                type="file"
                                className="hidden"
                                accept={config.accept}
                                onChange={(e) => {
                                  const file = e.target.files?.[0];
                                  if (file) {
                                    // Client-side validation before upload
                                    const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10MB
                                    if (file.size > MAX_FILE_SIZE) {
                                      toast({
                                        title: 'File too large',
                                        description: `File size exceeds ${MAX_FILE_SIZE / (1024 * 1024)}MB limit.`,
                                        variant: 'destructive',
                                      });
                                      return;
                                    }
                                    handleUpload(docType, file);
                                  }
                                }}
                                disabled={uploading !== null}
                              />
                            </label>
                          </>
                        )}
                      </div>
                    ) : (
                      <label className="block cursor-pointer">
                        <div className="border-2 border-dashed border-border hover:border-accent/50 rounded-xl p-8 text-center transition-colors">
                          {uploading === docType ? (
                            <div className="flex flex-col items-center">
                              <Loader2 className="w-10 h-10 text-accent animate-spin mb-3" />
                              <p className="font-medium">Uploading...</p>
                            </div>
                          ) : (
                            <>
                              <Upload className="w-10 h-10 text-muted-foreground mx-auto mb-3" />
                              <p className="font-medium mb-1">Click to upload</p>
                              <p className="text-sm text-muted-foreground">
                                PNG, JPG or PDF (max 10MB)
                              </p>
                            </>
                          )}
                        </div>
                        <input
                          type="file"
                          className="hidden"
                          accept={config.accept}
                          onChange={(e) => {
                            const file = e.target.files?.[0];
                            if (file) {
                              // Client-side validation before upload
                              const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10MB
                              if (file.size > MAX_FILE_SIZE) {
                                toast({
                                  title: 'File too large',
                                  description: `File size exceeds ${MAX_FILE_SIZE / (1024 * 1024)}MB limit.`,
                                  variant: 'destructive',
                                });
                                return;
                              }
                              handleUpload(docType, file);
                            }
                          }}
                          disabled={uploading !== null}
                        />
                      </label>
                    )}
                  </CardContent>
                </Card>
              );
            })}
          </div>

          {/* Completion Status */}
          {/* Check for: id_proof, address_proof, income_document (non-bank), and bank_statement */}
          {(() => {
            const idProof = getDocumentForType('id_proof');
            const addressProof = getDocumentForType('address_proof');
            const incomeDoc = getDocumentForType('income_document');
            const bankStatement = getDocumentForType('bank_statement');
            
            const allVerified = 
              idProof?.verification_status === 'verified' &&
              addressProof?.verification_status === 'verified' &&
              incomeDoc?.verification_status === 'verified' &&
              bankStatement?.verification_status === 'verified';
            
            return allVerified;
          })() && (
            <Card className="mt-8 border-success/50 bg-success/5">
              <CardContent className="flex items-center justify-between py-6">
                <div className="flex items-center gap-3">
                  <CheckCircle2 className="w-8 h-8 text-success" />
                  <div>
                    <h3 className="font-medium">KYC Verification Complete!</h3>
                    <p className="text-sm text-muted-foreground">
                      You can now proceed to add your financial details.
                    </p>
                  </div>
                </div>
                <Button variant="accent" onClick={() => navigate('/financial-details')}>
                  Continue
                </Button>
              </CardContent>
            </Card>
          )}
        </div>
      </main>
    </div>
  );
}
