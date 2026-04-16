import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/hooks/useAuth';
import { supabase } from '@/integrations/supabase/client';
import { Navbar } from '@/components/layout/Navbar';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { useToast } from '@/hooks/use-toast';
import { 
  Users, 
  FileCheck, 
  CreditCard, 
  TrendingUp,
  Search,
  Filter,
  Loader2,
  CheckCircle2,
  XCircle,
  Clock,
  AlertCircle,
  Eye,
  Trash2,
  UserX,
  Mail,
  Phone,
  Calendar,
  MapPin
} from 'lucide-react';

type ApplicationStatus = 'pending' | 'under_review' | 'approved' | 'rejected' | 'modified_offer';

interface Application {
  id: string;
  user_id: string;
  requested_amount: number;
  loan_purpose: string;
  credit_score: number | null;
  risk_score: number | null;
  eligible_amount: number | null;
  interest_rate: number | null;
  emi_amount: number | null;
  status: ApplicationStatus;
  created_at: string;
  decision_notes?: string | null;
  profiles: {
    full_name: string | null;
    email: string | null;
  } | null;
}

interface UserProfile {
  id: string;
  user_id: string;
  full_name: string | null;
  email: string | null;
  phone: string | null;
  date_of_birth: string | null;
  address: string | null;
  city: string | null;
  state: string | null;
  postal_code: string | null;
  created_at: string;
  applicationCount?: number;
  kycStatus?: 'pending' | 'verified' | 'failed' | 'none';
}

interface Stats {
  totalUsers: number;
  totalApplications: number;
  pendingApplications: number;
  approvedLoans: number;
  totalDisbursed: number; // in INR
}

const formatINR = (value: number | null | undefined) => {
  if (value == null || Number.isNaN(value)) return '₹0';
  return `
${Number(value).toLocaleString('en-IN')}`;
};

const getRiskBucket = (riskScore: number | null) => {
  if (riskScore == null) return 'Unknown';
  if (riskScore <= 0.3) return 'Low';
  if (riskScore <= 0.6) return 'Medium';
  return 'High';
};

export default function AdminDashboard() {
  const { user, isAdmin, loading: authLoading } = useAuth();
  const navigate = useNavigate();
  const { toast } = useToast();
  const [loading, setLoading] = useState(true);
  const [applications, setApplications] = useState<Application[]>([]);
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [stats, setStats] = useState<Stats>({
    totalUsers: 0,
    totalApplications: 0,
    pendingApplications: 0,
    approvedLoans: 0,
    totalDisbursed: 0,
  });
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [userSearchTerm, setUserSearchTerm] = useState('');
  const [activeTab, setActiveTab] = useState<'applications' | 'users'>('applications');
  const [userToDelete, setUserToDelete] = useState<{ id: string; name: string | null } | null>(null);
  const [selectedUserLoans, setSelectedUserLoans] = useState<{ userName: string, loans: Application[] } | null>(null);

  useEffect(() => {
    if (!authLoading) {
      if (!user) {
        navigate('/auth');
      } else if (!isAdmin) {
        toast({
          title: 'Access Denied',
          description: 'You do not have admin privileges.',
          variant: 'destructive',
        });
        navigate('/dashboard');
      }
    }
  }, [user, isAdmin, authLoading, navigate, toast]);

  useEffect(() => {
    if (user && isAdmin) {
      fetchData();
    }
  }, [user, isAdmin]);

  const fetchData = async () => {
    try {
      // Fetch applications
      const { data: appsData, error: appsError } = await supabase
        .from('loan_applications')
        .select('*')
        .order('created_at', { ascending: false });

      if (appsError) throw appsError;

      // Fetch all profiles
      const { data: allProfilesData, error: profilesError } = await supabase
        .from('profiles')
        .select('*')
        .order('created_at', { ascending: false });

      if (profilesError) throw profilesError;

      // Fetch KYC documents
      const { data: kycData } = await supabase
        .from('kyc_documents')
        .select('user_id, verification_status');

      // Map profiles to applications
      const appsWithProfiles = appsData?.map(app => ({
        ...app,
        profiles: allProfilesData?.find(p => p.user_id === app.user_id) || null
      })) || [];

      // Enhance user profiles with application count and KYC status
      const usersWithStats = allProfilesData?.map(profile => {
        const userApps = appsData?.filter(a => a.user_id === profile.user_id) || [];
        const userKyc = kycData?.filter(k => k.user_id === profile.user_id) || [];
        
        let kycStatus: 'pending' | 'verified' | 'failed' | 'none' = 'none';
        if (userKyc.length > 0) {
          const hasVerified = userKyc.some(k => k.verification_status === 'verified');
          const hasFailed = userKyc.some(k => k.verification_status === 'failed');
          const hasPending = userKyc.some(k => k.verification_status === 'pending');
          
          if (hasVerified) kycStatus = 'verified';
          else if (hasFailed) kycStatus = 'failed';
          else if (hasPending) kycStatus = 'pending';
        }

        return {
          ...profile,
          applicationCount: userApps.length,
          kycStatus,
        };
      }) || [];

      setApplications(appsWithProfiles as Application[]);
      setUsers(usersWithStats as UserProfile[]);

      // Calculate stats
      const totalApplications = appsData?.length || 0;
      const pendingApplications = appsData?.filter(a => a.status === 'pending' || a.status === 'under_review').length || 0;
      const approvedLoans = appsData?.filter(a => a.status === 'approved').length || 0;
      const totalDisbursed = appsData
        ?.filter(a => a.status === 'approved')
        .reduce((sum, a) => sum + Number(a.eligible_amount || a.requested_amount), 0) || 0;

      setStats({
        totalUsers: allProfilesData?.length || 0,
        totalApplications,
        pendingApplications,
        approvedLoans,
        totalDisbursed,
      });
    } catch (error) {
      console.error('Error fetching data:', error);
    } finally {
      setLoading(false);
    }
  };

  const updateApplicationStatus = async (appId: string, newStatus: ApplicationStatus) => {
    try {
      const { error } = await supabase
        .from('loan_applications')
        .update({ status: newStatus })
        .eq('id', appId);

      if (error) throw error;

      toast({
        title: 'Status updated',
        description: `Application status changed to ${newStatus}.`,
      });

      fetchData();
    } catch (error) {
      console.error('Error updating status:', error);
      toast({
        title: 'Update failed',
        description: 'Failed to update application status.',
        variant: 'destructive',
      });
    }
  };

  const getStatusBadge = (status: ApplicationStatus) => {
    const config: Record<ApplicationStatus, { label: string; variant: 'default' | 'secondary' | 'destructive' | 'outline'; icon: React.ComponentType<{ className?: string }> }> = {
      pending: { label: 'Pending', variant: 'secondary', icon: Clock },
      under_review: { label: 'Under Review', variant: 'default', icon: AlertCircle },
      approved: { label: 'Approved', variant: 'default', icon: CheckCircle2 },
      rejected: { label: 'Rejected', variant: 'destructive', icon: XCircle },
      modified_offer: { label: 'Modified', variant: 'outline', icon: AlertCircle },
    };

    const { label, variant, icon: Icon } = config[status];

    return (
      <Badge variant={variant} className="flex items-center gap-1">
        <Icon className="w-3 h-3" />
        {label}
      </Badge>
    );
  };

  const deleteUser = async (userId: string, userName: string | null) => {
    try {
      // Use the RPC function to delete user and all associated data
      const { error } = await supabase.rpc('delete_user_and_data', {
        target_user_id: userId
      });

      if (error) throw error;

      toast({
        title: 'User deleted',
        description: `User "${userName || 'Unknown'}" has been permanently deleted.`,
      });

      setUserToDelete(null);
      fetchData();
    } catch (error: unknown) {
      console.error('Error deleting user:', error);
      const errorMessage = error instanceof Error ? error.message : 'Failed to delete user. Please check permissions.';
      toast({
        title: 'Delete failed',
        description: errorMessage,
        variant: 'destructive',
      });
    }
  };

  const getKycBadge = (status: 'pending' | 'verified' | 'failed' | 'none') => {
    const config = {
      verified: { label: 'Verified', variant: 'default' as const, className: 'bg-green-500/10 text-green-700 border-green-500/20' },
      pending: { label: 'Pending', variant: 'secondary' as const, className: 'bg-yellow-500/10 text-yellow-700 border-yellow-500/20' },
      failed: { label: 'Failed', variant: 'destructive' as const, className: 'bg-red-500/10 text-red-700 border-red-500/20' },
      none: { label: 'No KYC', variant: 'outline' as const, className: 'bg-gray-500/10 text-gray-700 border-gray-500/20' },
    };

    const { label, variant, className } = config[status];
    return <Badge variant={variant} className={className}>{label}</Badge>;
  };

  const filteredApplications = applications.filter(app => {
    const matchesSearch = 
      app.profiles?.full_name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      app.profiles?.email?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      app.id.toLowerCase().includes(searchTerm.toLowerCase());
    
    const matchesStatus = statusFilter === 'all' || app.status === statusFilter;
    
    return matchesSearch && matchesStatus;
  });

  const filteredUsers = users.filter(user => {
    const matchesSearch = 
      user.full_name?.toLowerCase().includes(userSearchTerm.toLowerCase()) ||
      user.email?.toLowerCase().includes(userSearchTerm.toLowerCase()) ||
      user.phone?.toLowerCase().includes(userSearchTerm.toLowerCase()) ||
      user.city?.toLowerCase().includes(userSearchTerm.toLowerCase());
    
    return matchesSearch;
  });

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
        <div className="container mx-auto max-w-7xl">
          <div className="mb-8">
            <h1 className="text-3xl font-display font-bold mb-2">Admin Dashboard</h1>
            <p className="text-muted-foreground">
              Manage users, loan applications, and monitor platform activity.
            </p>
          </div>

          {/* Stats Cards */}
          <div className="grid sm:grid-cols-2 lg:grid-cols-5 gap-4 mb-8">
            {[
              { label: 'Total Users', value: stats.totalUsers, icon: Users, color: 'text-accent' },
              { label: 'Applications', value: stats.totalApplications, icon: FileCheck, color: 'text-accent' },
              { label: 'Pending Review', value: stats.pendingApplications, icon: Clock, color: 'text-warning' },
              { label: 'Approved Loans', value: stats.approvedLoans, icon: CreditCard, color: 'text-success' },
              { label: 'Total Disbursed', value: formatINR(stats.totalDisbursed), icon: TrendingUp, color: 'text-accent' },
            ].map((stat, i) => (
              <Card key={i}>
                <CardContent className="pt-6">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm text-muted-foreground">{stat.label}</p>
                      <p className={`text-2xl font-display font-bold ${stat.color}`}>{stat.value}</p>
                    </div>
                    <stat.icon className={`w-8 h-8 ${stat.color} opacity-50`} />
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>

          {/* Tabs for Applications and Users */}
          <div className="mb-6">
            <div className="flex gap-2 border-b border-border">
              <button
                onClick={() => setActiveTab('applications')}
                className={`px-6 py-3 font-medium transition-colors relative ${
                  activeTab === 'applications'
                    ? 'text-accent border-b-2 border-accent'
                    : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                <div className="flex items-center gap-2">
                  <FileCheck className="w-4 h-4" />
                  Loan Applications
                </div>
              </button>
              <button
                onClick={() => setActiveTab('users')}
                className={`px-6 py-3 font-medium transition-colors relative ${
                  activeTab === 'users'
                    ? 'text-accent border-b-2 border-accent'
                    : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                <div className="flex items-center gap-2">
                  <Users className="w-4 h-4" />
                  User Management
                </div>
              </button>
            </div>
          </div>

          {/* Applications Table */}
          {activeTab === 'applications' && (
            <Card>
              <CardHeader>
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                  <div>
                    <CardTitle>Loan Applications</CardTitle>
                    <CardDescription>Review and manage all applications</CardDescription>
                  </div>
                  <div className="flex flex-col sm:flex-row gap-3">
                    <div className="relative">
                      <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                      <Input
                        placeholder="Search applications..."
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                        className="pl-9 w-full sm:w-64"
                      />
                    </div>
                    <Select value={statusFilter} onValueChange={setStatusFilter}>
                      <SelectTrigger className="w-full sm:w-40">
                        <Filter className="w-4 h-4 mr-2" />
                        <SelectValue placeholder="Status" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="all">All Status</SelectItem>
                        <SelectItem value="pending">Pending</SelectItem>
                        <SelectItem value="under_review">Under Review</SelectItem>
                        <SelectItem value="approved">Approved</SelectItem>
                        <SelectItem value="rejected">Rejected</SelectItem>
                        <SelectItem value="modified_offer">Modified</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              </CardHeader>
              <CardContent>
                {filteredApplications.length === 0 ? (
                  <div className="text-center py-12 text-muted-foreground">
                    No applications found
                  </div>
                ) : (
                  <div className="space-y-4">
                    {filteredApplications.map((app) => (
                      <div
                        key={app.id}
                        className="flex flex-col lg:flex-row lg:items-center justify-between p-4 rounded-xl bg-secondary/30 border border-border gap-4"
                      >
                        <div className="space-y-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-medium">
                              {app.profiles?.full_name || 'Unknown User'}
                            </span>
                            {getStatusBadge(app.status)}
                          </div>
                          <p className="text-sm text-muted-foreground">
                            {app.profiles?.email} • {formatINR(app.requested_amount)} • {app.loan_purpose.replace(/_/g, ' ')}
                          </p>
                          <p className="text-xs text-muted-foreground">
                            Applied: {new Date(app.created_at).toLocaleDateString()} • Credit Score: {app.credit_score || 'N/A'} • Risk: {getRiskBucket(app.risk_score)}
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
                          {app.decision_notes && (app.status === 'rejected' || app.status === 'modified_offer') && (
                            <p className="text-xs text-destructive">
                              {app.decision_notes}
                            </p>
                          )}
                        </div>
                        <div className="flex items-center gap-2 flex-wrap">
                          {(app.status === 'pending' || app.status === 'under_review') && (
                            <>
                              <Button
                                size="sm"
                                variant="success"
                                onClick={() => updateApplicationStatus(app.id, 'approved')}
                              >
                                <CheckCircle2 className="w-4 h-4 mr-1" />
                                Approve
                              </Button>
                              <Button
                                size="sm"
                                variant="destructive"
                                onClick={() => updateApplicationStatus(app.id, 'rejected')}
                              >
                                <XCircle className="w-4 h-4 mr-1" />
                                Reject
                              </Button>
                            </>
                          )}
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => navigate(`/application/${app.id}`)}
                          >
                            <Eye className="w-4 h-4 mr-1" />
                            View
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          )}

          {/* Users Management Table */}
          {activeTab === 'users' && (
            <Card>
              <CardHeader>
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                  <div>
                    <CardTitle>User Management</CardTitle>
                    <CardDescription>View and manage all registered users</CardDescription>
                  </div>
                  <div className="relative">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                    <Input
                      placeholder="Search users..."
                      value={userSearchTerm}
                      onChange={(e) => setUserSearchTerm(e.target.value)}
                      className="pl-9 w-full sm:w-64"
                    />
                  </div>
                </div>
              </CardHeader>
              <CardContent>
                {filteredUsers.length === 0 ? (
                  <div className="text-center py-12 text-muted-foreground">
                    No users found
                  </div>
                ) : (
                  <div className="space-y-4">
                    {filteredUsers.map((user) => (
                      <div
                        key={user.id}
                        className="flex flex-col lg:flex-row lg:items-start justify-between p-5 rounded-xl bg-secondary/30 border border-border gap-4 hover:bg-secondary/50 transition-colors"
                      >
                        <div className="flex-1 space-y-2">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-medium text-lg">
                              {user.full_name || 'Unnamed User'}
                            </span>
                            {user.kycStatus && getKycBadge(user.kycStatus)}
                          </div>
                          
                          <div className="grid sm:grid-cols-2 gap-2 text-sm text-muted-foreground">
                            {user.email && (
                              <div className="flex items-center gap-2">
                                <Mail className="w-4 h-4" />
                                {user.email}
                              </div>
                            )}
                            {user.phone && (
                              <div className="flex items-center gap-2">
                                <Phone className="w-4 h-4" />
                                {user.phone}
                              </div>
                            )}
                            {user.date_of_birth && (
                              <div className="flex items-center gap-2">
                                <Calendar className="w-4 h-4" />
                                DOB: {new Date(user.date_of_birth).toLocaleDateString()}
                              </div>
                            )}
                            {(user.city || user.state) && (
                              <div className="flex items-center gap-2">
                                <MapPin className="w-4 h-4" />
                                {[user.city, user.state].filter(Boolean).join(', ')}
                              </div>
                            )}
                          </div>

                          {user.address && (
                            <p className="text-xs text-muted-foreground">
                              <MapPin className="w-3 h-3 inline mr-1" />
                              {user.address}
                              {user.postal_code && ` - ${user.postal_code}`}
                            </p>
                          )}

                          <div className="flex items-center gap-4 text-xs text-muted-foreground pt-1">
                            <span>
                              Joined: {new Date(user.created_at).toLocaleDateString()}
                            </span>
                            <span className="flex items-center gap-1">
                              <FileCheck className="w-3 h-3" />
                              {user.applicationCount || 0} Application{user.applicationCount !== 1 ? 's' : ''}
                            </span>
                          </div>
                        </div>
                        
                            <div className="flex items-start gap-2">
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => {
                                const userLoans = applications.filter(app => app.user_id === user.user_id);
                                setSelectedUserLoans({ userName: user.full_name || 'User', loans: userLoans });
                              }}
                              className="gap-2"
                            >
                              <Eye className="w-4 h-4" />
                              View Loans
                            </Button>
                            <Button
                              size="sm"
                              variant="destructive"
                              onClick={() => setUserToDelete({ id: user.user_id, name: user.full_name })}
                              className="gap-2"
                            >
                              <Trash2 className="w-4 h-4" />
                              Delete User
                            </Button>
                          </div>

                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          )}
        </div>
      </main>

      {/* Delete User Confirmation Dialog */}
      <AlertDialog open={!!userToDelete} onOpenChange={(open) => !open && setUserToDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Are you absolutely sure?</AlertDialogTitle>
            <AlertDialogDescription>
              This will permanently delete the user <strong>"{userToDelete?.name || 'Unknown'}"</strong> and all their associated data, including:
              <ul className="list-disc list-inside mt-2 space-y-1">
                <li>Profile information</li>
                <li>Loan applications</li>
                <li>KYC documents</li>
                <li>Financial details</li>
                <li>All other related records</li>
              </ul>
              <p className="mt-3 font-semibold text-destructive">
                This action cannot be undone.
              </p>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => userToDelete && deleteUser(userToDelete.id, userToDelete.name)}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              Delete Permanently
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* View User Loans Dialog */}
      <AlertDialog open={!!selectedUserLoans} onOpenChange={(open) => !open && setSelectedUserLoans(null)}>
        <AlertDialogContent className="max-w-3xl max-h-[80vh] overflow-y-auto">
          <AlertDialogHeader>
            <AlertDialogTitle>Loans for {selectedUserLoans?.userName}</AlertDialogTitle>
            <AlertDialogDescription>
              All loan applications submitted by this user.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <div className="space-y-4 py-4">
            {selectedUserLoans?.loans.length === 0 ? (
              <p className="text-center py-8 text-muted-foreground">No loans found for this user.</p>
            ) : (
              selectedUserLoans?.loans.map((app) => (
                <div key={app.id} className="p-4 rounded-lg bg-secondary/30 border border-border">
                  <div className="flex justify-between items-start mb-2">
                    <div>
                      <p className="font-semibold text-lg">{formatINR(app.requested_amount)}</p>
                      <p className="text-sm text-muted-foreground">{app.loan_purpose.replace(/_/g, ' ')}</p>
                    </div>
                    {getStatusBadge(app.status)}
                  </div>
                  <div className="grid grid-cols-2 gap-2 text-xs text-muted-foreground">
                    <p>Applied: {new Date(app.created_at).toLocaleDateString()}</p>
                    <p>Risk Score: {app.risk_score || 'N/A'} ({getRiskBucket(app.risk_score)})</p>
                    {app.interest_rate && <p>Interest Rate: {app.interest_rate}%</p>}
                    {app.emi_amount && <p>EMI: {formatINR(app.emi_amount)}</p>}
                  </div>
                  <Button 
                    variant="link" 
                    size="sm" 
                    className="mt-2 p-0 h-auto"
                    onClick={() => {
                      setSelectedUserLoans(null);
                      navigate(`/application/${app.id}`);
                    }}
                  >
                    View Full Details
                  </Button>
                </div>
              ))
            )}
          </div>
          <AlertDialogFooter>
            <AlertDialogAction onClick={() => setSelectedUserLoans(null)}>Close</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
