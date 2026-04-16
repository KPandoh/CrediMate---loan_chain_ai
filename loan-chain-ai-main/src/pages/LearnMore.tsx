import { Navbar } from '@/components/layout/Navbar';
import { Button } from '@/components/ui/button';
import { ArrowRight, Shield, Brain, Zap, FileCheck, BarChart3, Lock } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/hooks/useAuth';

export default function LearnMore() {
  const navigate = useNavigate();
  const { user } = useAuth();

  return (
    <div className="min-h-screen bg-background">
      <Navbar />

      <main className="pt-24 pb-16 px-4">
        <div className="container mx-auto max-w-5xl space-y-12">
          {/* Hero */}
          <section>
            <h1 className="text-3xl md:text-4xl font-display font-bold mb-4">
              What is CrediMate?
            </h1>
            <p className="text-muted-foreground text-lg max-w-3xl">
              CrediMate is an AI + blockchain powered lending platform that helps users
              get fair, transparent credit decisions. We combine KYC verification,
              financial profiling, and smart risk scoring into a single smooth
              experience.
            </p>
          </section>

          {/* How CrediMate works */}
          <section className="space-y-4">
            <h2 className="text-2xl font-display font-semibold">How the platform works</h2>
            <ol className="list-decimal list-inside space-y-2 text-muted-foreground">
              <li>
                <span className="font-medium text-foreground">Sign up & complete KYC.</span>{' '}
                Upload your Indian government ID and documents. We use OCR and automated
                checks to verify your identity.
              </li>
              <li>
                <span className="font-medium text-foreground">Share your financial details.</span>{' '}
                Provide income, employment, and basic banking information so we can
                understand your repayment capacity.
              </li>
              <li>
                <span className="font-medium text-foreground">AI credit & risk scoring.</span>{' '}
                Our models analyze your profile and repayment data to compute a credit
                score and risk score for each loan application.
              </li>
              <li>
                <span className="font-medium text-foreground">Loan offer & tracking.</span>{' '}
                Based on your score, you receive a personalized loan offer that you can
                accept and then track repayments directly from the dashboard.
              </li>
            </ol>
          </section>

          {/* Key capabilities */}
          <section className="space-y-4">
            <h2 className="text-2xl font-display font-semibold">Key capabilities</h2>
            <div className="grid md:grid-cols-2 gap-4">
              <div className="flex gap-3 p-4 rounded-xl border border-border bg-card">
                <Brain className="w-6 h-6 text-accent mt-1" />
                <div>
                  <h3 className="font-semibold">AI-powered credit analysis</h3>
                  <p className="text-sm text-muted-foreground">
                    We use machine learning to analyze KYC, financial details, and
                    repayment history to generate consistent, data-driven credit
                    decisions.
                  </p>
                </div>
              </div>

              <div className="flex gap-3 p-4 rounded-xl border border-border bg-card">
                <Shield className="w-6 h-6 text-accent mt-1" />
                <div>
                  <h3 className="font-semibold">Secure by design</h3>
                  <p className="text-sm text-muted-foreground">
                    Sensitive data is stored securely, and all access is controlled via
                    authenticated user sessions with role-based permissions for admins.
                  </p>
                </div>
              </div>

              <div className="flex gap-3 p-4 rounded-xl border border-border bg-card">
                <FileCheck className="w-6 h-6 text-accent mt-1" />
                <div>
                  <h3 className="font-semibold">Automated KYC & document checks</h3>
                  <p className="text-sm text-muted-foreground">
                    Documents are parsed using OCR so that admins and the scoring engine
                    can work with structured data instead of manual reviews.
                  </p>
                </div>
              </div>

              <div className="flex gap-3 p-4 rounded-xl border border-border bg-card">
                <BarChart3 className="w-6 h-6 text-accent mt-1" />
                <div>
                  <h3 className="font-semibold">Transparent risk & repayment views</h3>
                  <p className="text-sm text-muted-foreground">
                    Both users and admins can see application status, risk scores, and
                    repayment schedules in a clear, structured dashboard.
                  </p>
                </div>
              </div>

              <div className="flex gap-3 p-4 rounded-xl border border-border bg-card">
                <Zap className="w-6 h-6 text-accent mt-1" />
                <div>
                  <h3 className="font-semibold">Fast decisions</h3>
                  <p className="text-sm text-muted-foreground">
                    Automated workflows reduce manual review time so that users can get
                    to an approval decision much faster than with traditional lenders.
                  </p>
                </div>
              </div>

              <div className="flex gap-3 p-4 rounded-xl border border-border bg-card">
                <Lock className="w-6 h-6 text-accent mt-1" />
                <div>
                  <h3 className="font-semibold">Role-based admin controls</h3>
                  <p className="text-sm text-muted-foreground">
                    An admin dashboard allows reviewers to manage loan applications,
                    update statuses, and oversee platform health while regular users see
                    only their own data.
                  </p>
                </div>
              </div>
            </div>
          </section>

          {/* Call to action */}
          <section className="mt-8 border border-dashed border-accent/40 rounded-2xl p-6 flex flex-col md:flex-row items-start md:items-center justify-between gap-4 bg-accent/5">
            <div>
              <h2 className="text-xl font-display font-semibold mb-1">
                Ready to try CrediMate?
              </h2>
              <p className="text-sm text-muted-foreground max-w-xl">
                Create an account to complete KYC, see your personalized credit score,
                and apply for your first loan in just a few minutes.
              </p>
            </div>
            <Button
              variant="accent"
              onClick={() => navigate(user ? '/dashboard' : '/auth?mode=signup')}
              className="self-start md:self-center"
            >
              {user ? 'Go to Dashboard' : 'Start your application'}
              <ArrowRight className="w-4 h-4 ml-2" />
            </Button>
          </section>
        </div>
      </main>
    </div>
  );
}
