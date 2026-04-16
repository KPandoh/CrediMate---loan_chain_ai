import { useState, useEffect, useCallback } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useAuth } from '@/hooks/useAuth';
import { supabase } from '@/integrations/supabase/client';
import { Navbar } from '@/components/layout/Navbar';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { useToast } from '@/hooks/use-toast';
import { 
  ArrowLeft, 
  Loader2, 
  CheckCircle2, 
  XCircle, 
  Clock, 
  AlertCircle,
  Calendar,
  IndianRupee,
  TrendingUp,
  FileText,
  Trash2,
  User,
  Shield
} from 'lucide-react';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";

type ApplicationStatus = 'pending' | 'under_review' | 'approved' | 'rejected' | 'modified_offer';

interface LoanApplication {
  id: string;
  user_id: string;
  requested_amount: number;
  loan_purpose: string;
  loan_tenure_months: number;
  credit_score: number | null;
  risk_score: number | null;
  eligible_amount: number | null;
  interest_rate: number | null;
  emi_amount: number | null;
  status: ApplicationStatus;
  decision_notes: string | null;
  created_at: string;
}

interface Repayment {
  id: string;
  due_date: string;
  amount: number;
  status: string;
  paid_date: string | null;
}

interface UserDetails {
  profile: {
    full_name: string | null;
    email: string | null;
    phone: string | null;
    city: string | null;
    state: string | null;
  } | null;
  kyc: Array<{
    id: string;
    document_type: string;
    verification_status: string;
  }>;
  financial: {
    monthly_income: number;
    employment_status: string;
    existing_emis: number | null;
  } | null;
}

export default function ApplicationDetails() {
  const { id } = useParams();
  const { user, isAdmin, loading: authLoading } = useAuth();
  const navigate = useNavigate();
  const { toast } = useToast();
  const [loading, setLoading] = useState(true);
  const [application, setApplication] = useState<LoanApplication | null>(null);
  const [repayments, setRepayments] = useState<Repayment[]>([]);
  const [deleting, setDeleting] = useState(false);
  const [updatingStatus, setUpdatingStatus] = useState(false);
  const [userDetails, setUserDetails] = useState<UserDetails | null>(null);

  const fetchApplication = useCallback(async () => {
    if (!id) return;
    
    try {
      const { data: appData, error: appError } = await supabase
        .from('loan_applications')
        .select('*')
        .eq('id', id)
        .single();

      if (appError) throw appError;
      setApplication(appData as LoanApplication);

      if (appData.status === 'approved') {
        const { data: repData } = await supabase
          .from('loan_repayments')
          .select('*')
          .eq('loan_application_id', id)
          .order('due_date', { ascending: true });
        
        setRepayments(repData || []);
      }

      // If admin, fetch additional details about the applicant
      if (isAdmin) {
        const userId = appData.user_id;
        
        const [profileRes, kycRes, financialRes] = await Promise.all([
          supabase.from('profiles').select('full_name, email, phone, city, state').eq('user_id', userId).maybeSingle(),
          supabase.from('kyc_documents').select('id, document_type, verification_status').eq('user_id', userId),
          supabase.from('financial_details').select('monthly_income, employment_status, existing_emis').eq('user_id', userId).maybeSingle()
        ]);

        setUserDetails({
          profile: profileRes.data,
          kyc: kycRes.data || [],
          financial: financialRes.data
        });
      }
    } catch (error) {
      console.error('Error fetching application:', error);
      navigate('/dashboard');
    } finally {
      setLoading(false);
    }
  }, [id, isAdmin, navigate]);

  useEffect(() => {
    if (!authLoading && !user) {
      navigate('/auth');
    }
  }, [user, authLoading, navigate]);

  useEffect(() => {
    if (user && id) {
      fetchApplication();
    }
  }, [user, id, fetchApplication]);

  const handleUpdateStatus = async (newStatus: ApplicationStatus) => {
    try {
      setUpdatingStatus(true);
      const { error } = await supabase
        .from('loan_applications')
        .update({ 
          status: newStatus,
          updated_at: new Date().toISOString()
        })
        .eq('id', id);

      if (error) throw error;

      toast({
        title: 'Status Updated',
        description: `Application status has been changed to ${newStatus.replace('_', ' ')}.`,
      });
      
      fetchApplication();
    } catch (error) {
      console.error('Error updating status:', error);
      toast({
        title: 'Update Failed',
        description: 'Failed to update application status.',
        variant: 'destructive',
      });
    } finally {
      setUpdatingStatus(false);
    }
  };

  const handleDeleteApplication = async () => {
    if (!application || !id || !user) return;

    try {
      setDeleting(true);

      // Delete repayments first due to foreign key constraints
      await supabase
        .from('loan_repayments')
        .delete()
        .eq('loan_application_id', id);

      const { error } = await supabase
        .from('loan_applications')
        .delete()
        .eq('id', id);

      if (error) throw error;

      toast({
        title: 'Application deleted',
        description: 'Your loan application has been removed.',
      });

      navigate(isAdmin ? '/admin' : '/dashboard');
    } catch (error) {
      console.error('Delete error:', error);
      toast({
        title: 'Could not delete',
        description: 'There was an error deleting this application. Please try again.',
        variant: 'destructive',
      });
    } finally {
      setDeleting(false);
    }
  };

  const getStatusConfig = (status: ApplicationStatus) => {
    const config: Record<ApplicationStatus, { label: string; color: string; icon: React.ComponentType<{ className?: string }>; description: string }> = {
      pending: { 
        label: 'Pending Review', 
        color: 'bg-secondary text-secondary-foreground', 
        icon: Clock,
        description: 'This application is waiting for review.'
      },
      under_review: { 
        label: 'Under Review', 
        color: 'bg-accent/20 text-accent', 
        icon: AlertCircle,
        description: 'This application is currently being reviewed.'
      },
      approved: { 
        label: 'Approved', 
        color: 'bg-success/20 text-success', 
        icon: CheckCircle2,
        description: 'This loan application has been approved.'
      },
      rejected: { 
        label: 'Rejected', 
        color: 'bg-destructive/20 text-destructive', 
        icon: XCircle,
        description: 'This application was not approved.'
      },
      modified_offer: { 
        label: 'Modified Offer', 
        color: 'bg-warning/20 text-warning', 
        icon: AlertCircle,
        description: 'A modified offer has been made.'
      },
    };
    return config[status];
  };

  if (authLoading || loading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-accent" />
      </div>
    );
  }

  if (!application) {
    return null;
  }

  const statusConfig = getStatusConfig(application.status);
  const StatusIcon = statusConfig.icon;
  const totalPaid = repayments.filter(r => r.status === 'paid').length;
  const progressPercent = repayments.length > 0 ? (totalPaid / repayments.length) * 100 : 0;

  return (
    <div className="min-h-screen bg-background">
      <Navbar />
      
      <main className="pt-24 pb-12 px-4">
        <div className="container mx-auto max-w-5xl">
          <div className="flex items-center justify-between mb-6">
            <Button 
              variant="ghost" 
              onClick={() => navigate(isAdmin ? '/admin' : '/dashboard')}
            >
              <ArrowLeft className="w-4 h-4 mr-2" />
              Back to {isAdmin ? 'Admin Panel' : 'Dashboard'}
            </Button>

            <div className="flex items-center gap-2">
              {isAdmin && (application.status === 'pending' || application.status === 'under_review') && (
                <>
                  <Button
                    variant="success"
                    size="sm"
                    className="gap-2"
                    disabled={updatingStatus}
                    onClick={() => handleUpdateStatus('approved')}
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    Approve
                  </Button>
                  <Button
                    variant="destructive"
                    size="sm"
                    className="gap-2"
                    disabled={updatingStatus}
                    onClick={() => handleUpdateStatus('rejected')}
                  >
                    <XCircle className="w-4 h-4" />
                    Reject
                  </Button>
                </>
              )}

              <AlertDialog>
                <AlertDialogTrigger asChild>
                  <Button
                    variant="outline"
                    size="sm"
                    className="gap-2 text-destructive hover:text-destructive"
                    disabled={deleting}
                  >
                    {deleting ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Trash2 className="w-4 h-4" />
                    )}
                    Delete
                  </Button>
                </AlertDialogTrigger>
                <AlertDialogContent>
                  <AlertDialogHeader>
                    <AlertDialogTitle>Are you absolutely sure?</AlertDialogTitle>
                    <AlertDialogDescription>
                      This action cannot be undone. This will permanently delete this
                      loan application and remove it from our servers.
                    </AlertDialogDescription>
                  </AlertDialogHeader>
                  <AlertDialogFooter>
                    <AlertDialogCancel>Cancel</AlertDialogCancel>
                    <AlertDialogAction
                      onClick={handleDeleteApplication}
                      className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                    >
                      Delete
                    </AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
            </div>
          </div>

          <div className="grid lg:grid-cols-3 gap-8">
            <div className="lg:col-span-2 space-y-8">
              {/* Status Banner */}
              <div className={`rounded-2xl p-6 ${statusConfig.color}`}>
                <div className="flex items-start gap-4">
                  <div className="w-12 h-12 rounded-xl bg-card flex items-center justify-center">
                    <StatusIcon className="w-6 h-6" />
                  </div>
                  <div>
                    <h1 className="text-2xl font-display font-bold mb-1">{statusConfig.label}</h1>
                    <p className="opacity-80">{isAdmin ? `Application ID: ${application.id}` : statusConfig.description}</p>
                  </div>
                </div>
              </div>

              {/* Loan Details */}
              <Card>
                <CardHeader>
                  <div className="flex items-center gap-2">
                    <FileText className="w-5 h-5 text-accent" />
                    <CardTitle className="text-lg">Loan Details</CardTitle>
                  </div>
                </CardHeader>
                <CardContent>
                  <div className="grid sm:grid-cols-2 gap-6">
                    <div className="space-y-4">
                      <div>
                        <p className="text-sm text-muted-foreground">Requested Amount</p>
                        <p className="text-xl font-bold">₹{Number(application.requested_amount).toLocaleString('en-IN')}</p>
                      </div>
                      <div>
                        <p className="text-sm text-muted-foreground">Purpose</p>
                        <p className="font-semibold capitalize">{application.loan_purpose.replace(/_/g, ' ')}</p>
                      </div>
                      <div>
                        <p className="text-sm text-muted-foreground">Tenure</p>
                        <p className="font-semibold">{application.loan_tenure_months} months</p>
                      </div>
                    </div>
                    <div className="space-y-4">
                      {application.eligible_amount && (
                        <div>
                          <p className="text-sm text-muted-foreground">Approved Amount</p>
                          <p className="text-xl font-bold text-accent">₹{Number(application.eligible_amount).toLocaleString('en-IN')}</p>
                        </div>
                      )}
                      {application.interest_rate && (
                        <div>
                          <p className="text-sm text-muted-foreground">Interest Rate</p>
                          <p className="font-semibold">{application.interest_rate}% p.a.</p>
                        </div>
                      )}
                      {application.emi_amount && (
                        <div>
                          <p className="text-sm text-muted-foreground">Monthly EMI</p>
                          <p className="font-semibold text-accent">₹{Number(application.emi_amount).toLocaleString('en-IN')}</p>
                        </div>
                      )}
                    </div>
                  </div>
                  <div className="mt-6 pt-6 border-t flex justify-between items-center text-sm text-muted-foreground">
                    <span>Application ID: {application.id}</span>
                    <span>Applied on: {new Date(application.created_at).toLocaleDateString()}</span>
                  </div>
                </CardContent>
              </Card>

              {/* Admin-only: Conditions Section */}
              {isAdmin && userDetails && (
                <div className="space-y-6">
                  <h2 className="text-xl font-display font-bold flex items-center gap-2">
                    <Shield className="w-5 h-5 text-accent" />
                    Applicant Conditions & Background
                  </h2>

                  <div className="grid sm:grid-cols-2 gap-6">
                    {/* KYC Section */}
                    <Card>
                      <CardHeader className="pb-3">
                        <CardTitle className="text-md flex items-center gap-2">
                          <CheckCircle2 className="w-4 h-4 text-accent" />
                          KYC Documents
                        </CardTitle>
                      </CardHeader>
                      <CardContent>
                        {userDetails.kyc.length === 0 ? (
                          <p className="text-sm text-muted-foreground italic">No KYC documents uploaded</p>
                        ) : (
                          <div className="space-y-3">
                            {userDetails.kyc.map((doc) => (
                              <div key={doc.id} className="flex items-center justify-between p-2 rounded bg-secondary/30 text-sm">
                                <span className="capitalize">{doc.document_type.replace('_', ' ')}</span>
                                <Badge variant={doc.verification_status === 'verified' ? 'default' : 'secondary'}>
                                  {doc.verification_status}
                                </Badge>
                              </div>
                            ))}
                          </div>
                        )}
                      </CardContent>
                    </Card>

                    {/* Financial Section */}
                    <Card>
                      <CardHeader className="pb-3">
                        <CardTitle className="text-md flex items-center gap-2">
                          <IndianRupee className="w-4 h-4 text-accent" />
                          Financial Background
                        </CardTitle>
                      </CardHeader>
                      <CardContent>
                        {userDetails.financial ? (
                          <div className="space-y-3 text-sm">
                            <div className="flex justify-between">
                              <span className="text-muted-foreground">Monthly Income:</span>
                              <span className="font-semibold">₹{Number(userDetails.financial.monthly_income).toLocaleString('en-IN')}</span>
                            </div>
                            <div className="flex justify-between">
                              <span className="text-muted-foreground">Employment:</span>
                              <span className="font-semibold capitalize">{userDetails.financial.employment_status.replace('_', ' ')}</span>
                            </div>
                            <div className="flex justify-between">
                              <span className="text-muted-foreground">Existing EMIs:</span>
                              <span className="font-semibold text-destructive">₹{Number(userDetails.financial.existing_emis || 0).toLocaleString('en-IN')}</span>
                            </div>
                          </div>
                        ) : (
                          <p className="text-sm text-muted-foreground italic">Financial details not provided</p>
                        )}
                      </CardContent>
                    </Card>
                  </div>
                </div>
              )}

              {/* Repayment Schedule (for approved loans) */}
              {application.status === 'approved' && repayments.length > 0 && (
                <Card>
                  <CardHeader>
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <Calendar className="w-5 h-5 text-accent" />
                        <CardTitle className="text-lg">Repayment Schedule</CardTitle>
                      </div>
                      <Badge variant="outline">{totalPaid} / {repayments.length} paid</Badge>
                    </div>
                    <div className="mt-4">
                      <div className="flex justify-between text-xs text-muted-foreground mb-1">
                        <span>Repayment Progress</span>
                        <span>{Math.round(progressPercent)}%</span>
                      </div>
                      <Progress value={progressPercent} className="h-1.5" />
                    </div>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-2">
                      {repayments.map((repayment, i) => (
                        <div 
                          key={repayment.id}
                          className="flex items-center justify-between p-3 rounded-lg bg-secondary/30 text-sm"
                        >
                          <div className="flex items-center gap-3">
                            <span className="text-muted-foreground w-6">#{i + 1}</span>
                            <div>
                              <p className="font-medium">₹{Number(repayment.amount).toLocaleString('en-IN')}</p>
                              <p className="text-xs text-muted-foreground">
                                {new Date(repayment.due_date).toLocaleDateString()}
                              </p>
                            </div>
                          </div>
                          <Badge variant={repayment.status === 'paid' ? 'default' : 'secondary'}>
                            {repayment.status}
                          </Badge>
                        </div>
                      ))}
                    </div>
                  </CardContent>
                </Card>
              )}
            </div>

            <div className="space-y-6">
              {/* Credit Analysis */}
              <Card>
                <CardHeader>
                  <div className="flex items-center gap-2">
                    <TrendingUp className="w-5 h-5 text-accent" />
                    <CardTitle className="text-lg">Analysis</CardTitle>
                  </div>
                </CardHeader>
                <CardContent className="space-y-6">
                  {application.credit_score && (
                    <div className="text-center pb-4 border-b">
                      <div className="text-5xl font-display font-bold text-accent mb-2">
                        {application.credit_score}
                      </div>
                      <div className="text-sm text-muted-foreground">Credit Score</div>
                      <div className="mt-4 h-1.5 bg-secondary rounded-full overflow-hidden">
                        <div 
                          className="h-full bg-gradient-accent"
                          style={{ width: `${(application.credit_score / 900) * 100}%` }}
                        />
                      </div>
                    </div>
                  )}
                  {application.risk_score !== null && (
                    <div className="space-y-2">
                      <div className="flex justify-between text-sm">
                        <span className="text-muted-foreground">Risk Probability</span>
                        <span className="font-semibold">{application.risk_score}%</span>
                      </div>
                      <div className="h-1.5 bg-secondary rounded-full overflow-hidden">
                        <div 
                          className={`h-full ${application.risk_score < 40 ? 'bg-success' : application.risk_score < 70 ? 'bg-warning' : 'bg-destructive'}`}
                          style={{ width: `${application.risk_score}%` }}
                        />
                      </div>
                      <p className="text-xs text-muted-foreground pt-1">
                        {application.risk_score < 40 
                          ? 'Low risk profile. High probability of timely repayment.'
                          : application.risk_score < 70 
                            ? 'Moderate risk. Requires thorough verification.'
                            : 'High risk profile. Caution advised.'}
                      </p>
                    </div>
                  )}
                </CardContent>
              </Card>

              {/* Applicant Info (Admin only) */}
              {isAdmin && userDetails?.profile && (
                <Card>
                  <CardHeader>
                    <div className="flex items-center gap-2">
                      <User className="w-5 h-5 text-accent" />
                      <CardTitle className="text-lg">Applicant Info</CardTitle>
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-4 text-sm">
                    <div>
                      <p className="text-muted-foreground">Full Name</p>
                      <p className="font-medium">{userDetails.profile.full_name}</p>
                    </div>
                    <div>
                      <p className="text-muted-foreground">Email Address</p>
                      <p className="font-medium break-all">{userDetails.profile.email}</p>
                    </div>
                    {userDetails.profile.phone && (
                      <div>
                        <p className="text-muted-foreground">Phone Number</p>
                        <p className="font-medium">{userDetails.profile.phone}</p>
                      </div>
                    )}
                    {userDetails.profile.city && (
                      <div>
                        <p className="text-muted-foreground">Location</p>
                        <p className="font-medium">{userDetails.profile.city}, {userDetails.profile.state}</p>
                      </div>
                    )}
                  </CardContent>
                </Card>
              )}
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
