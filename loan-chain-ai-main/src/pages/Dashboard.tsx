import { useEffect, useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/hooks/useAuth';
import { useToast } from '@/hooks/use-toast';
import { supabase } from '@/integrations/supabase/client';
import { Navbar } from '@/components/layout/Navbar';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { 
  FileCheck, 
  CreditCard, 
  BarChart3, 
  ArrowRight, 
  Upload,
  IndianRupee,
  Clock,
  CheckCircle2,
  XCircle,
  AlertCircle,
  Loader2
} from 'lucide-react';

type ApplicationStatus = 'pending' | 'under_review' | 'approved' | 'rejected' | 'modified_offer';

interface LoanApplication {
  id: string;
  requested_amount: number;
  loan_purpose: string;
  loan_tenure_months: number;
  credit_score: number | null;
  risk_score: number | null;
  eligible_amount: number | null;
  interest_rate: number | null;
  emi_amount: number | null;
  status: ApplicationStatus;
  created_at: string;
  decision_notes?: string | null;
}

interface KYCDocument {
  id: string;
  document_type: string;
  verification_status: string;
}

const formatINR = (value: number | null | undefined) => {
  if (value == null || Number.isNaN(value)) return 'N/A';
  return `
${Number(value).toLocaleString('en-IN')}`;
};

const getRiskBucket = (riskScore: number | null) => {
  if (riskScore == null) return 'Unknown';
  if (riskScore <= 0.3) return 'Low';
  if (riskScore <= 0.6) return 'Medium';
  return 'High';
};

  export default function Dashboard() {
    const { user, loading: authLoading } = useAuth();
    const navigate = useNavigate();
    const { toast } = useToast();
    const [loading, setLoading] = useState(true);
    const [applications, setApplications] = useState<LoanApplication[]>([]);
    const [documents, setDocuments] = useState<KYCDocument[]>([]);
    const [profile, setProfile] = useState<{ full_name: string } | null>(null);

    const fetchData = useCallback(async () => {
      if (!user) return;
      try {
        const [applicationsRes, documentsRes, profileRes] = await Promise.all([
          supabase
            .from('loan_applications')
            .select('*')
            .eq('user_id', user.id)
            .order('created_at', { ascending: false }),
          supabase
            .from('kyc_documents')
            .select('id, document_type, verification_status')
            .eq('user_id', user.id),
          supabase
            .from('profiles')
            .select('full_name')
            .eq('id', user.id)
            .single(),
        ]);

        if (applicationsRes.data) setApplications(applicationsRes.data as LoanApplication[]);
        if (documentsRes.data) setDocuments(documentsRes.data);
        if (profileRes.data) setProfile(profileRes.data);
      } catch (error) {
        console.error('Error fetching data:', error);
      } finally {
        setLoading(false);
      }
    }, [user]);

    useEffect(() => {
      if (!authLoading && !user) {
        navigate('/auth');
      }
    }, [user, authLoading, navigate]);

    useEffect(() => {
      if (user) {
        fetchData();
      }
    }, [user, fetchData]);


  useEffect(() => {
    if (!user) return;

    const channel = supabase
      .channel('loan_status_updates')
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'loan_applications',
          filter: `user_id=eq.${user.id}`,
        },
        (payload) => {
          setApplications((current) =>
            current.map((app) =>
              app.id === payload.new.id ? { ...app, ...payload.new } : app
            )
          );
          
          toast({
            title: 'Application Updated',
            description: `Your loan application status has been updated to ${payload.new.status}.`,
          });
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [user, toast]);

  const getKYCProgress = () => {
    const requiredDocs = ['id_proof', 'address_proof', 'income_document'];
    const verifiedDocs = documents.filter(d => d.verification_status === 'verified').length;
    return (verifiedDocs / requiredDocs.length) * 100;
  };

  const getStatusBadge = (status: ApplicationStatus) => {
    const statusConfig: Record<ApplicationStatus, { label: string; variant: 'default' | 'secondary' | 'destructive' | 'outline'; icon: React.ComponentType<{ className?: string }> }> = {
      pending: { label: 'Pending', variant: 'secondary', icon: Clock },
      under_review: { label: 'Under Review', variant: 'default', icon: AlertCircle },
      approved: { label: 'Approved', variant: 'default', icon: CheckCircle2 },
      rejected: { label: 'Rejected', variant: 'destructive', icon: XCircle },
      modified_offer: { label: 'Modified Offer', variant: 'outline', icon: AlertCircle },
    };

    const config = statusConfig[status];
    const Icon = config.icon;

    const extraClasses =
      status === 'approved' ? 'bg-success/20 text-success border-success/40' : '';

    return (
      <Badge
        variant={config.variant}
        className={`flex items-center gap-1 ${extraClasses}`.trim()}
      >
        <Icon className="w-3 h-3" />
        {config.label}
      </Badge>
    );
  };

  if (authLoading || loading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-accent" />
      </div>
    );
  }

  const kycProgress = getKYCProgress();
  const hasFinancialDetails = applications.some(a => a.credit_score !== null);

  return (
    <div className="min-h-screen bg-background">
      <Navbar />
      
      <main className="pt-24 pb-12 px-4">
        <div className="container mx-auto max-w-6xl">
          {/* Welcome Header */}
          <div className="mb-8">
            <h1 className="text-3xl font-display font-bold mb-2">
              Welcome back, {profile?.full_name || user?.email?.split('@')[0]}!
            </h1>
            <p className="text-muted-foreground">
              Track your loan applications and manage your financial profile.
            </p>
          </div>

          {/* Progress Cards */}
          <div className="grid md:grid-cols-3 gap-6 mb-8">
            {/* KYC Status */}
            <Card className="border-border hover:border-accent/50 transition-colors">
              <CardHeader className="pb-2">
                <div className="flex items-center justify-between">
                  <CardTitle className="text-lg font-medium">KYC Verification</CardTitle>
                  <FileCheck className="w-5 h-5 text-accent" />
                </div>
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  <Progress value={kycProgress} className="h-2" />
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-muted-foreground">{Math.round(kycProgress)}% Complete</span>
                    <Button 
                      variant="ghost" 
                      size="sm" 
                      onClick={() => navigate('/kyc')}
                      className="text-accent"
                    >
                      {kycProgress < 100 ? 'Complete' : 'View'} <ArrowRight className="w-4 h-4 ml-1" />
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Financial Details */}
            <Card className="border-border hover:border-accent/50 transition-colors">
              <CardHeader className="pb-2">
                <div className="flex items-center justify-between">
                  <CardTitle className="text-lg font-medium">Financial Profile</CardTitle>
                  <CreditCard className="w-5 h-5 text-accent" />
                </div>
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  <Progress value={hasFinancialDetails ? 100 : 0} className="h-2" />
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-muted-foreground">
                      {hasFinancialDetails ? 'Completed' : 'Not started'}
                    </span>
                    <Button 
                      variant="ghost" 
                      size="sm" 
                      onClick={() => navigate('/financial-details')}
                      className="text-accent"
                    >
                      {hasFinancialDetails ? 'View' : 'Start'} <ArrowRight className="w-4 h-4 ml-1" />
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Credit Score */}
            <Card className="border-border hover:border-accent/50 transition-colors">
              <CardHeader className="pb-2">
                <div className="flex items-center justify-between">
                  <CardTitle className="text-lg font-medium">Credit Score</CardTitle>
                  <BarChart3 className="w-5 h-5 text-accent" />
                </div>
              </CardHeader>
              <CardContent>
                {applications.length > 0 && applications[0].credit_score ? (
                  <div className="flex items-end gap-2">
                    <span className="text-4xl font-display font-bold text-accent">
                      {applications[0].credit_score}
                    </span>
                    <span className="text-muted-foreground text-sm mb-1">/ 900</span>
                  </div>
                ) : (
                  <p className="text-muted-foreground text-sm">
                    Complete your financial profile to get your credit score.
                  </p>
                )}
              </CardContent>
            </Card>
          </div>

          {/* Quick Actions */}
          <div className="mb-8">
            <h2 className="text-xl font-display font-semibold mb-4">Quick Actions</h2>
            <div className="flex flex-wrap gap-3">
              <Button variant="accent" onClick={() => navigate('/kyc')}>
                <Upload className="w-4 h-4 mr-2" />
                Upload Documents
              </Button>
              <Button variant="outline" onClick={() => navigate('/financial-details')}>
                <IndianRupee className="w-4 h-4 mr-2" />
                Financial Details
              </Button>
              <Button variant="outline" onClick={() => navigate('/apply')}>
                <CreditCard className="w-4 h-4 mr-2" />
                Apply for Loan
              </Button>
            </div>
          </div>

          {/* Recent Applications */}
          <Card>
            <CardHeader>
              <CardTitle>Your Applications</CardTitle>
              <CardDescription>Track the status of your loan applications</CardDescription>
            </CardHeader>
            <CardContent>
              {applications.length === 0 ? (
                <div className="text-center py-12">
                  <CreditCard className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
                  <h3 className="text-lg font-medium mb-2">No applications yet</h3>
                  <p className="text-muted-foreground mb-4">
                    Complete your KYC and financial profile to apply for a loan.
                  </p>
                  <Button variant="accent" onClick={() => navigate('/apply')}>
                    Start Application
                  </Button>
                </div>
              ) : (
                <div className="space-y-4">
                  {applications.map((app) => (
                    <div
                      key={app.id}
                      className="flex flex-col sm:flex-row sm:items-center justify-between p-4 rounded-xl bg-secondary/30 border border-border gap-4"
                    >
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <span className="font-medium">
                            {formatINR(app.requested_amount)}
                          </span>
                          {getStatusBadge(app.status)}
                        </div>
                        <p className="text-sm text-muted-foreground">
                          {app.loan_purpose} • {app.loan_tenure_months} months
                        </p>
                        <p className="text-xs text-muted-foreground">
                          Applied: {new Date(app.created_at).toLocaleDateString()}
                        </p>
                        {(app.eligible_amount || app.emi_amount || app.interest_rate) && (
                          <p className="text-xs text-muted-foreground">
                            {app.eligible_amount != null && (
                              <>
                                Eligible: {formatINR(app.eligible_amount)}
                                {' • '}
                              </>
                            )}
                            {app.emi_amount != null && (
                              <>
                                EMI: {formatINR(app.emi_amount)}/month
                                {' • '}
                              </>
                            )}
                            {app.interest_rate != null && (
                              <>Rate: {app.interest_rate.toFixed(2)}% p.a.</>
                            )}
                          </p>
                        )}
                        {app.risk_score != null && (
                          <p className="text-xs text-muted-foreground">
                            Risk: {getRiskBucket(app.risk_score)} (score: {app.risk_score.toFixed(2)})
                          </p>
                        )}
                        {app.decision_notes && (app.status === 'rejected' || app.status === 'modified_offer') && (
                          <p className="text-xs text-destructive">
                            {app.decision_notes}
                          </p>
                        )}
                      </div>
                      <div className="flex items-center gap-4">
                        {app.credit_score && (
                          <div className="text-right">
                            <p className="text-sm text-muted-foreground">Credit Score</p>
                            <p className="font-semibold text-accent">{app.credit_score}</p>
                          </div>
                        )}
                        <Button 
                          variant="ghost" 
                          size="sm"
                          onClick={() => navigate(`/application/${app.id}`)}
                        >
                          View Details <ArrowRight className="w-4 h-4 ml-1" />
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </main>
    </div>
  );
}
