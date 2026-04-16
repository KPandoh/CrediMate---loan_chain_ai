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
import { useToast } from '@/hooks/use-toast';
import { ArrowLeft, Loader2, IndianRupee, Briefcase, Building } from 'lucide-react';
import { z } from 'zod';

// Format number in Indian numbering system (e.g., 10,00,000)
function formatIndianNumber(value: string | number): string {
  if (!value && value !== 0) return '';
  const numStr = value.toString().replace(/,/g, '');
  const num = parseFloat(numStr);
  if (isNaN(num)) return '';
  
  // Convert to Indian numbering system
  const parts = numStr.split('.');
  let integerPart = parts[0];
  const decimalPart = parts[1];
  
  // Apply Indian comma formatting
  const lastThree = integerPart.slice(-3);
  const otherNumbers = integerPart.slice(0, -3);
  
  if (otherNumbers !== '') {
    integerPart = otherNumbers.replace(/\B(?=(\d{2})+(?!\d))/g, ',') + ',' + lastThree;
  } else {
    integerPart = lastThree;
  }
  
  return decimalPart ? `${integerPart}.${decimalPart}` : integerPart;
}

// Remove commas and return numeric value
function parseIndianNumber(value: string): string {
  return value.replace(/,/g, '');
}

const financialSchema = z.object({
  annual_income: z.number().min(1000, 'Please enter a valid annual income'),
  monthly_expenses: z.number().min(0, 'Monthly expenses cannot be negative'),
  existing_loans: z.number().min(0, 'Existing loans cannot be negative'),
  employment_type: z.string().min(1, 'Please select employment type'),
  employer_name: z.string().min(2, 'Please enter employer name'),
  employment_years: z.number().min(0, 'Years cannot be negative'),
  bank_name: z.string().min(2, 'Please enter bank name'),
});

export default function FinancialDetails() {
  const { user, loading: authLoading } = useAuth();
  const navigate = useNavigate();
  const { toast } = useToast();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  
  const [formData, setFormData] = useState({
    annual_income: '',
    monthly_expenses: '',
    existing_loans: '0',
    employment_type: '',
    employer_name: '',
    employment_years: '',
    bank_name: '',
  });
  const [showOtherBankInput, setShowOtherBankInput] = useState(false);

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

  const fetchFinancialDetails = async () => {
    try {
      const { data, error } = await supabase
        .from('financial_details')
        .select('*')
        .maybeSingle();

      if (error) throw error;

      if (data) {
        const bankName = data.bank_name || '';
        // Check if bank name is in the predefined list
        const predefinedBanks = [
          'State Bank of India', 'HDFC Bank', 'ICICI Bank', 'Axis Bank',
          'Punjab National Bank', 'Bank of Baroda', 'Canara Bank', 'Union Bank of India',
          'IndusInd Bank', 'Kotak Mahindra Bank', 'IDFC First Bank', 'Federal Bank',
          'Yes Bank', 'Bank of India', 'Indian Bank', 'Central Bank of India',
          'UCO Bank', 'Indian Overseas Bank', 'South Indian Bank'
        ];
        const isPredefined = predefinedBanks.includes(bankName);
        
        setFormData({
          annual_income: data.annual_income?.toString() || '',
          monthly_expenses: data.monthly_expenses?.toString() || '',
          existing_loans: data.existing_loans?.toString() || '0',
          employment_type: data.employment_type || '',
          employer_name: data.employer_name || '',
          employment_years: data.employment_years?.toString() || '',
          bank_name: isPredefined ? bankName : (bankName ? 'Other' : ''),
        });
        setShowOtherBankInput(!isPredefined && !!bankName);
      }
    } catch (error) {
      console.error('Error fetching financial details:', error);
    } finally {
      setLoading(false);
    }
  };

  const validateForm = () => {
    try {
      financialSchema.parse({
        annual_income: parseFloat(formData.annual_income) || 0,
        monthly_expenses: parseFloat(formData.monthly_expenses) || 0,
        existing_loans: parseFloat(formData.existing_loans) || 0,
        employment_type: formData.employment_type,
        employer_name: formData.employer_name,
        employment_years: parseInt(formData.employment_years) || 0,
        bank_name: formData.bank_name,
      });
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
    
    if (!validateForm() || !user) return;

    setSaving(true);

    try {
      const payload = {
        user_id: user.id,
        annual_income: parseFloat(formData.annual_income),
        monthly_expenses: parseFloat(formData.monthly_expenses),
        existing_loans: parseFloat(formData.existing_loans) || 0,
        employment_type: formData.employment_type,
        employer_name: formData.employer_name,
        employment_years: parseInt(formData.employment_years),
        bank_name: formData.bank_name,
      };

      const { error } = await supabase
        .from('financial_details')
        .upsert(payload, { onConflict: 'user_id' });

      if (error) throw error;

      toast({
        title: 'Details saved',
        description: 'Your financial details have been saved successfully.',
      });

      navigate('/apply');
    } catch (error) {
      console.error('Save error:', error);
      toast({
        title: 'Save failed',
        description: 'There was an error saving your details. Please try again.',
        variant: 'destructive',
      });
    } finally {
      setSaving(false);
    }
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
        <div className="container mx-auto max-w-2xl">
          <Button 
            variant="ghost" 
            className="mb-6" 
            onClick={() => navigate('/dashboard')}
          >
            <ArrowLeft className="w-4 h-4 mr-2" />
            Back to Dashboard
          </Button>

          <div className="mb-8">
            <h1 className="text-3xl font-display font-bold mb-2">Financial Details</h1>
            <p className="text-muted-foreground">
              Provide your financial information to calculate your credit score and loan eligibility.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-6">
            {/* Income Section */}
            <Card>
              <CardHeader>
                <div className="flex items-center gap-2">
                  <IndianRupee className="w-5 h-5 text-accent" />
                  <CardTitle className="text-lg">Income & Expenses</CardTitle>
                </div>
                <CardDescription>Your monthly and annual financial information</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid md:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="annual_income">Annual Income (₹)</Label>
                    <Input
                      id="annual_income"
                      type="text"
                      inputMode="numeric"
                      placeholder="10,00,000"
                      value={formatIndianNumber(formData.annual_income)}
                      onChange={(e) => {
                        const cleaned = parseIndianNumber(e.target.value);
                        // Only allow numbers
                        if (cleaned === '' || /^\d+$/.test(cleaned)) {
                          setFormData({ ...formData, annual_income: cleaned });
                        }
                      }}
                    />
                    {errors.annual_income && (
                      <p className="text-sm text-destructive">{errors.annual_income}</p>
                    )}
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="monthly_expenses">Monthly Expenses (₹)</Label>
                    <Input
                      id="monthly_expenses"
                      type="text"
                      inputMode="numeric"
                      placeholder="25,000"
                      value={formatIndianNumber(formData.monthly_expenses)}
                      onChange={(e) => {
                        const cleaned = parseIndianNumber(e.target.value);
                        // Only allow numbers
                        if (cleaned === '' || /^\d+$/.test(cleaned)) {
                          setFormData({ ...formData, monthly_expenses: cleaned });
                        }
                      }}
                    />
                    {errors.monthly_expenses && (
                      <p className="text-sm text-destructive">{errors.monthly_expenses}</p>
                    )}
                  </div>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="existing_loans">Existing Loan EMIs (₹)</Label>
                  <Input
                    id="existing_loans"
                    type="text"
                    inputMode="numeric"
                    placeholder="0"
                    value={formatIndianNumber(formData.existing_loans)}
                    onChange={(e) => {
                      const cleaned = parseIndianNumber(e.target.value);
                      // Only allow numbers
                      if (cleaned === '' || /^\d+$/.test(cleaned)) {
                        setFormData({ ...formData, existing_loans: cleaned });
                      }
                    }}
                  />
                  {errors.existing_loans && (
                    <p className="text-sm text-destructive">{errors.existing_loans}</p>
                  )}
                </div>
              </CardContent>
            </Card>

            {/* Employment Section */}
            <Card>
              <CardHeader>
                <div className="flex items-center gap-2">
                  <Briefcase className="w-5 h-5 text-accent" />
                  <CardTitle className="text-lg">Employment Details</CardTitle>
                </div>
                <CardDescription>Your current employment information</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid md:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="employment_type">Employment Type</Label>
                    <Select
                      value={formData.employment_type}
                      onValueChange={(value) => setFormData({ ...formData, employment_type: value })}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Select type" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="salaried">Salaried</SelectItem>
                        <SelectItem value="self_employed">Self Employed</SelectItem>
                        <SelectItem value="business_owner">Business Owner</SelectItem>
                        <SelectItem value="freelancer">Freelancer</SelectItem>
                      </SelectContent>
                    </Select>
                    {errors.employment_type && (
                      <p className="text-sm text-destructive">{errors.employment_type}</p>
                    )}
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="employment_years">Years of Experience</Label>
                    <Input
                      id="employment_years"
                      type="number"
                      placeholder="5"
                      value={formData.employment_years}
                      onChange={(e) => setFormData({ ...formData, employment_years: e.target.value })}
                    />
                    {errors.employment_years && (
                      <p className="text-sm text-destructive">{errors.employment_years}</p>
                    )}
                  </div>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="employer_name">Employer / Company Name</Label>
                  <Input
                    id="employer_name"
                    placeholder="Tech Corp Inc."
                    value={formData.employer_name}
                    onChange={(e) => setFormData({ ...formData, employer_name: e.target.value })}
                  />
                  {errors.employer_name && (
                    <p className="text-sm text-destructive">{errors.employer_name}</p>
                  )}
                </div>
              </CardContent>
            </Card>

            {/* Banking Section */}
            <Card>
              <CardHeader>
                <div className="flex items-center gap-2">
                  <Building className="w-5 h-5 text-accent" />
                  <CardTitle className="text-lg">Banking Information</CardTitle>
                </div>
                <CardDescription>Your primary bank details</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-2">
                  <Label htmlFor="bank_name">Bank Name</Label>
                  <Select
                    value={showOtherBankInput ? 'Other' : formData.bank_name}
                    onValueChange={(value) => {
                      if (value === 'Other') {
                        setShowOtherBankInput(true);
                        setFormData({ ...formData, bank_name: '' });
                      } else {
                        setShowOtherBankInput(false);
                        setFormData({ ...formData, bank_name: value });
                      }
                    }}
                  >
                    <SelectTrigger id="bank_name">
                      <SelectValue placeholder="Select your bank" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="Axis Bank">Axis Bank</SelectItem>
                      <SelectItem value="Bank of Baroda">Bank of Baroda</SelectItem>
                      <SelectItem value="Bank of India">Bank of India</SelectItem>
                      <SelectItem value="Canara Bank">Canara Bank</SelectItem>
                      <SelectItem value="Central Bank of India">Central Bank of India</SelectItem>
                      <SelectItem value="Federal Bank">Federal Bank</SelectItem>
                      <SelectItem value="HDFC Bank">HDFC Bank</SelectItem>
                      <SelectItem value="ICICI Bank">ICICI Bank</SelectItem>
                      <SelectItem value="IDFC First Bank">IDFC First Bank</SelectItem>
                      <SelectItem value="Indian Bank">Indian Bank</SelectItem>
                      <SelectItem value="Indian Overseas Bank">Indian Overseas Bank</SelectItem>
                      <SelectItem value="IndusInd Bank">IndusInd Bank</SelectItem>
                      <SelectItem value="Kotak Mahindra Bank">Kotak Mahindra Bank</SelectItem>
                      <SelectItem value="Punjab National Bank">Punjab National Bank (PNB)</SelectItem>
                      <SelectItem value="South Indian Bank">South Indian Bank</SelectItem>
                      <SelectItem value="State Bank of India">State Bank of India (SBI)</SelectItem>
                      <SelectItem value="UCO Bank">UCO Bank</SelectItem>
                      <SelectItem value="Union Bank of India">Union Bank of India</SelectItem>
                      <SelectItem value="Yes Bank">Yes Bank</SelectItem>
                      <SelectItem value="Other">Other (Please specify below)</SelectItem>
                    </SelectContent>
                  </Select>
                  {showOtherBankInput && (
                    <Input
                      id="bank_name_other"
                      placeholder="Enter bank name"
                      value={formData.bank_name}
                      onChange={(e) => setFormData({ ...formData, bank_name: e.target.value })}
                      className="mt-2"
                    />
                  )}
                  {errors.bank_name && (
                    <p className="text-sm text-destructive">{errors.bank_name}</p>
                  )}
                </div>
              </CardContent>
            </Card>

            <div className="flex gap-4">
              <Button type="button" variant="outline" onClick={() => navigate('/dashboard')}>
                Cancel
              </Button>
              <Button type="submit" variant="accent" disabled={saving} className="flex-1">
                {saving ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  'Save & Continue to Loan Application'
                )}
              </Button>
            </div>
          </form>
        </div>
      </main>
    </div>
  );
}
