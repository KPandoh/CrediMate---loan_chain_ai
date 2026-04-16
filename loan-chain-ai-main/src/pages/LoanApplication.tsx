import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/hooks/useAuth';
import { supabase } from '@/integrations/supabase/client';
import { Navbar } from '@/components/layout/Navbar';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Slider } from '@/components/ui/slider';
import { useToast } from '@/hooks/use-toast';
import { ArrowLeft, Loader2, Calculator, TrendingUp, AlertCircle, Check } from 'lucide-react';
import { z } from 'zod';

const loanSchema = z.object({
  requested_amount: z.number().min(10000, 'Minimum loan amount is ₹10,000').max(10000000, 'Maximum loan amount is ₹1,00,00,000'),
  loan_purpose: z.string().min(1, 'Please select a loan purpose'),
  loan_tenure_months: z.number().min(6, 'Minimum tenure is 6 months').max(84, 'Maximum tenure is 84 months'),
  selected_bank: z.string().min(1, 'Please select a bank'),
});

interface FinancialDetails {
  annual_income: number;
  monthly_expenses: number;
  existing_loans: number;
  employment_years: number;
}

export default function LoanApplication() {
  const { user, loading: authLoading } = useAuth();
  const navigate = useNavigate();
  const { toast } = useToast();
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [financialDetails, setFinancialDetails] = useState<FinancialDetails | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});

    const [formData, setFormData] = useState({
    requested_amount: 10000,
    loan_purpose: '',
    loan_tenure_months: 36,
    selected_bank: '',
  });

  const [eligibility, setEligibility] = useState<{
    creditScore: number;
    riskScore: number;
    eligibleAmount: number;
    interestRate: number;
    emi: number;
  } | null>(null);

  useEffect(() => {
    if (!authLoading && !user) {
      navigate('/auth');
    }
  }, [user, authLoading, navigate]);

  useEffect(() => {
    if (user) {
      fetchFinancialDetails();
    }
  }, [user]);

  useEffect(() => {
    if (financialDetails) {
      calculateEligibility();
    }
  }, [formData.requested_amount, formData.loan_tenure_months, financialDetails]);

  const fetchFinancialDetails = async () => {
    try {
      const { data, error } = await supabase
        .from('financial_details')
        .select('*')
        .maybeSingle();

      if (error) throw error;

      if (!data) {
        toast({
          title: 'Financial details required',
          description: 'Please complete your financial details first.',
          variant: 'destructive',
        });
        navigate('/financial-details');
        return;
      }

      setFinancialDetails(data as FinancialDetails);
    } catch (error) {
      console.error('Error fetching financial details:', error);
    } finally {
      setLoading(false);
    }
  };

  const calculateEligibility = () => {
    if (!financialDetails) return;

    const { annual_income, monthly_expenses, existing_loans, employment_years } = financialDetails;
    const monthly_income = annual_income / 12;

    // Mock credit score calculation (300-900 range)
    let creditScore = 650; // Base score

    // Income factor
    if (annual_income > 100000) creditScore += 50;
    else if (annual_income > 75000) creditScore += 30;
    else if (annual_income > 50000) creditScore += 15;

    // Employment stability
    if (employment_years > 10) creditScore += 40;
    else if (employment_years > 5) creditScore += 25;
    else if (employment_years > 2) creditScore += 10;

    // Debt-to-income ratio
    const dti = ((monthly_expenses + existing_loans) / monthly_income) * 100;
    if (dti < 20) creditScore += 50;
    else if (dti < 35) creditScore += 25;
    else if (dti > 50) creditScore -= 30;

    creditScore = Math.min(900, Math.max(300, creditScore));

    // Risk score (0-100, lower is better)
    let riskScore = 50;
    riskScore -= (creditScore - 600) / 10;
    riskScore += dti / 2;
    riskScore = Math.min(100, Math.max(0, riskScore));

    // Eligible amount (based on income and existing debts)
    const maxEMI = (monthly_income - monthly_expenses - existing_loans) * 0.4;
    const eligibleAmount = Math.min(
      formData.requested_amount,
      maxEMI * formData.loan_tenure_months * 0.8
    );

    // Interest rate based on credit score
    let interestRate = 15; // Base rate
    if (creditScore > 800) interestRate = 8;
    else if (creditScore > 750) interestRate = 10;
    else if (creditScore > 700) interestRate = 12;
    else if (creditScore > 650) interestRate = 13;

    // Calculate EMI
    const monthlyRate = interestRate / 12 / 100;
    const emi = (eligibleAmount * monthlyRate * Math.pow(1 + monthlyRate, formData.loan_tenure_months)) /
      (Math.pow(1 + monthlyRate, formData.loan_tenure_months) - 1);

    setEligibility({
      creditScore: Math.round(creditScore),
      riskScore: Math.round(riskScore * 10) / 10,
      eligibleAmount: Math.round(eligibleAmount),
      interestRate: Math.round(interestRate * 10) / 10,
      emi: Math.round(emi),
    });
  };

  const validateForm = () => {
    try {
      loanSchema.parse(formData);
      setErrors({});
      return true;
    } catch (err) {
      if (err instanceof z.ZodError) {
        const newErrors: Record<string, string> = {};
        err.errors.forEach((e) => {
          if (e.path[0]) {
            newErrors[e.path[0] as string] = e.message;
          }
        });
        setErrors(newErrors);
      }
      return false;
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!validateForm() || !user || !eligibility) return;

    setSubmitting(true);

    try {
      // All applications are now set to pending for admin approval
      const status = 'pending' as const;

      const { error } = await supabase.from('loan_applications').insert({
        user_id: user.id,
        requested_amount: formData.requested_amount,
        loan_purpose: formData.loan_purpose,
        loan_tenure_months: formData.loan_tenure_months,
        selected_bank: formData.selected_bank,
        credit_score: eligibility.creditScore,
        risk_score: eligibility.riskScore,
        eligible_amount: eligibility.eligibleAmount,
        interest_rate: eligibility.interestRate,
        emi_amount: eligibility.emi,
        status,
      });

      if (error) throw error;

      toast({
        title: 'Application Submitted',
        description: 'Your application has been received and is currently under review by our admin team.',
      });

      navigate('/dashboard');
    } catch (error) {
      console.error('Submit error:', error);
      toast({
        title: 'Submission failed',
        description: 'There was an error submitting your application. Please try again.',
        variant: 'destructive',
      });
    } finally {
      setSubmitting(false);
    }
  };

  if (authLoading || loading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-accent" />
      </div>
    );
  }

  const getCreditScoreColor = (score: number) => {
    if (score >= 750) return 'text-success';
    if (score >= 650) return 'text-warning';
    return 'text-destructive';
  };

    const isOverLimit = eligibility && formData.requested_amount > eligibility.eligibleAmount;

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
            <h1 className="text-3xl font-display font-bold mb-2">Apply for Loan</h1>
            <p className="text-muted-foreground">
              Configure your loan and see instant eligibility calculation.
            </p>
          </div>

          <div className="grid lg:grid-cols-2 gap-6">
            {/* Loan Configuration */}
            <form onSubmit={handleSubmit} className="space-y-6">
              <Card>
                <CardHeader>
                  <div className="flex items-center gap-2">
                    <Calculator className="w-5 h-5 text-accent" />
                    <CardTitle className="text-lg">Loan Details</CardTitle>
                  </div>
                  <CardDescription>Configure your loan amount and tenure</CardDescription>
                </CardHeader>
                <CardContent className="space-y-6">
                  <div className="space-y-4">
                    <div className="flex justify-between items-center">
                      <div className="flex items-center gap-2">
                        <Label>Loan Amount</Label>
                      </div>
                            <div className="flex items-center gap-2 text-xl md:text-xl">
                              <span className={`font-semibold text-xl md:text-xl ${isOverLimit ? 'text-destructive' : 'text-accent'}`}>₹</span>
                                <Input
                                  type="text"
                                  inputMode="numeric"
                                  className={`font-semibold h-auto border-none p-0 focus-visible:ring-0 w-48 text-xl md:text-xl bg-transparent ${isOverLimit ? 'text-destructive' : 'text-accent'}`}
                              value={formData.requested_amount.toLocaleString('en-IN')}

                          onChange={(e) => {
                            const value = e.target.value.replace(/,/g, '');
                            if (value === '' || /^\d+$/.test(value)) {
                              let numValue = parseInt(value, 10);
                              if (isNaN(numValue)) numValue = 0;
                              // Clamp value between min and max only when blurring or submitting? 
                              // For now just let them type, maybe clamp on blur or rely on validation.
                              // Actually, for immediate slider feedback, we need to update state.
                              // Validation will handle the constraints.
                              setFormData({ ...formData, requested_amount: numValue });
                            }
                          }}
                        />
                      </div>
                    </div>
                    <Slider
                      value={[formData.requested_amount]}
                      onValueChange={([value]) => setFormData({ ...formData, requested_amount: value })}
                      min={10000}
                      max={10000000}
                      step={10000}
                      className="py-4"
                    />
                    <div className="flex justify-between text-sm text-muted-foreground">
                      <span>₹10,000</span>
                      <span>₹1,00,00,000</span>
                    </div>
                    {errors.requested_amount && (
                      <p className="text-sm text-destructive">{errors.requested_amount}</p>
                    )}
                  </div>

                  <div className="space-y-4">
                    <div className="flex justify-between items-center">
                      <Label>Loan Tenure</Label>
                      <span className="text-xl font-semibold">
                        {formData.loan_tenure_months} months
                      </span>
                    </div>
                    <Slider
                      value={[formData.loan_tenure_months]}
                      onValueChange={([value]) => setFormData({ ...formData, loan_tenure_months: value })}
                      min={6}
                      max={84}
                      step={6}
                      className="py-4"
                    />
                    <div className="flex justify-between text-sm text-muted-foreground">
                      <span>6 months</span>
                      <span>84 months</span>
                    </div>
                  </div>

                  <div className="space-y-2">
                    <Label>Loan Purpose</Label>
                    <Select
                      value={formData.loan_purpose}
                      onValueChange={(value) => setFormData({ ...formData, loan_purpose: value })}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Select purpose" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="home_improvement">Home Improvement</SelectItem>
                        <SelectItem value="debt_consolidation">Debt Consolidation</SelectItem>
                        <SelectItem value="medical">Medical Expenses</SelectItem>
                        <SelectItem value="education">Education</SelectItem>
                        <SelectItem value="business">Business</SelectItem>
                        <SelectItem value="vehicle">Vehicle Purchase</SelectItem>
                          <SelectItem value="other">Other</SelectItem>
                        </SelectContent>
                      </Select>
                      {errors.loan_purpose && (
                        <p className="text-sm text-destructive">{errors.loan_purpose}</p>
                      )}
                    </div>

                    <div className="space-y-4 pt-4 border-t border-border">
                      <div className="flex items-center justify-between">
                        <Label className="text-base font-semibold">Banks Eligible</Label>
                        <span className="text-xs text-muted-foreground bg-secondary px-2 py-1 rounded-full">
                          Based on your score
                        </span>
                      </div>
                        <div className="grid grid-cols-2 gap-2 max-h-48 overflow-y-auto pr-2 custom-scrollbar">
                          {[
                            "State Bank of India",
                            "HDFC Bank",
                            "ICICI Bank",
                            "Axis Bank",
                            "Kotak Mahindra Bank",
                            "Bank of Baroda",
                            "Punjab National Bank",
                            "Canara Bank",
                            "Union Bank of India",
                            "IDFC FIRST Bank"
                          ].map((bank) => (
                            <button
                              key={bank}
                              type="button"
                              onClick={() => setFormData({ ...formData, selected_bank: bank })}
                              className={`flex items-center justify-between p-2 rounded-lg border transition-all text-left ${
                                formData.selected_bank === bank
                                  ? 'border-accent bg-accent/10'
                                  : 'border-border bg-secondary/20 hover:border-accent/50'
                              }`}
                            >
                              <div className="flex items-center gap-2 overflow-hidden">
                                <div className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                                  formData.selected_bank === bank ? 'bg-accent' : 'bg-success'
                                }`} />
                                <span className="text-xs font-medium truncate">{bank}</span>
                              </div>
                              {formData.selected_bank === bank && (
                                <Check className="w-3 h-3 text-accent shrink-0" />
                              )}
                            </button>
                          ))}
                        </div>
                        {errors.selected_bank && (
                          <p className="text-[10px] text-destructive">{errors.selected_bank}</p>
                        )}
                      <p className="text-[10px] text-muted-foreground text-center">
                        * Final approval and interest rates depend on individual bank policies
                      </p>
                    </div>
                  </CardContent>
                </Card>

              <Button
                type="submit"
                variant="accent"
                className="w-full"
                size="lg"
                disabled={submitting || !eligibility}
              >
                {submitting ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  'Submit Application'
                )}
              </Button>
            </form>

            {/* Eligibility Panel */}
            <div className="space-y-6">
              {eligibility && (
                <>
                  <Card className="border-accent/50">
                    <CardHeader>
                      <div className="flex items-center gap-2">
                        <TrendingUp className="w-5 h-5 text-accent" />
                        <CardTitle className="text-lg">Your Credit Score</CardTitle>
                      </div>
                    </CardHeader>
                    <CardContent>
                      <div className="text-center">
                        <div className={`text-6xl font-display font-bold ${getCreditScoreColor(eligibility.creditScore)}`}>
                          {eligibility.creditScore}
                        </div>
                        <div className="text-muted-foreground mt-2">out of 900</div>
                        <div className="mt-4 h-2 bg-secondary rounded-full overflow-hidden">
                          <div
                            className="h-full bg-gradient-accent transition-all duration-500"
                            style={{ width: `${(eligibility.creditScore / 900) * 100}%` }}
                          />
                        </div>
                      </div>
                    </CardContent>
                  </Card>

                  <Card>
                    <CardHeader>
                      <CardTitle className="text-lg">Loan Eligibility</CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-4">
                      <div className="flex justify-between items-center p-3 bg-secondary/30 rounded-lg">
                        <span className="text-muted-foreground">Eligible Amount</span>
                        <span className="text-xl font-semibold text-accent">
                          ₹{eligibility.eligibleAmount.toLocaleString('en-IN')}
                        </span>
                      </div>
                      <div className="flex justify-between items-center p-3 bg-secondary/30 rounded-lg">
                        <span className="text-muted-foreground">Interest Rate</span>
                        <span className="text-xl font-semibold">
                          {eligibility.interestRate}% p.a.
                        </span>
                      </div>
                      <div className="flex justify-between items-center p-3 bg-secondary/30 rounded-lg">
                        <span className="text-muted-foreground">Monthly EMI</span>
                        <span className="text-xl font-semibold text-accent">
                          ₹{eligibility.emi.toLocaleString('en-IN')}
                        </span>
                      </div>
                      <div className="flex justify-between items-center p-3 bg-secondary/30 rounded-lg">
                        <span className="text-muted-foreground">Risk Score</span>
                        <span className={`text-xl font-semibold ${eligibility.riskScore < 40 ? 'text-success' : eligibility.riskScore < 60 ? 'text-warning' : 'text-destructive'}`}>
                          {eligibility.riskScore}%
                        </span>
                      </div>
                    </CardContent>
                  </Card>

                  {eligibility.eligibleAmount < formData.requested_amount && (
                    <div className="flex items-start gap-3 p-4 bg-warning/10 border border-warning/30 rounded-xl">
                      <AlertCircle className="w-5 h-5 text-warning shrink-0 mt-0.5" />
                      <div className="text-sm">
                        <p className="font-medium text-warning">Modified Offer</p>
                        <p className="text-muted-foreground">
                          Based on your profile, you're eligible for ₹{eligibility.eligibleAmount.toLocaleString('en-IN')}
                          instead of the requested ₹{formData.requested_amount.toLocaleString('en-IN')}.
                        </p>
                      </div>
                    </div>
                  )}
                </>
              )}
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
