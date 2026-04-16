import { useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Navbar } from '@/components/layout/Navbar';
import { 
  Shield, 
  Zap, 
  Brain, 
  FileCheck, 
  CreditCard, 
  BarChart3,
  ArrowRight,
  CheckCircle2,
  Lock,
  Cpu
} from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';

const features = [
  {
    icon: Brain,
    title: 'AI-Powered Analysis',
    description: 'Advanced machine learning algorithms analyze your financial profile for accurate credit scoring.',
  },
  {
    icon: Shield,
    title: 'Blockchain Security',
    description: 'Your data is secured using decentralized blockchain technology for maximum protection.',
  },
  {
    icon: Zap,
    title: 'Instant Decisions',
    description: 'Get loan approval decisions in minutes, not days. Our automated system works 24/7.',
  },
  {
    icon: FileCheck,
    title: 'Smart KYC',
    description: 'OCR-powered document verification extracts and validates your information automatically.',
  },
  {
    icon: CreditCard,
    title: 'Flexible Loans',
    description: 'Personalized loan offers based on your credit score and financial situation.',
  },
  {
    icon: BarChart3,
    title: 'Risk Assessment',
    description: 'Transparent risk scoring helps you understand your loan eligibility.',
  },
];

const steps = [
  {
    step: '01',
    title: 'Register & Verify',
    description: 'Create your account and complete KYC verification by uploading your documents.',
  },
  {
    step: '02',
    title: 'AI Analysis',
    description: 'Our AI analyzes your financial data and generates your credit score.',
  },
  {
    step: '03',
    title: 'Get Your Offer',
    description: 'Receive a personalized loan offer based on your eligibility.',
  },
  {
    step: '04',
    title: 'Easy Repayment',
    description: 'Track and manage your loan repayments through our dashboard.',
  },
];

export default function Index() {
  const navigate = useNavigate();
  const { user } = useAuth();

  return (
    <div className="min-h-screen bg-background">
      <Navbar />
      
      {/* Hero Section */}
      <section className="relative pt-32 pb-20 overflow-hidden">
        {/* Background Elements */}
        <div className="absolute inset-0 bg-gradient-hero opacity-5" />
        <div className="absolute top-20 right-0 w-[600px] h-[600px] bg-accent/10 rounded-full blur-3xl" />
        <div className="absolute bottom-0 left-0 w-[400px] h-[400px] bg-primary/10 rounded-full blur-3xl" />
        
        <div className="container mx-auto px-4 relative">
          <div className="max-w-4xl mx-auto text-center">
            <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-accent/10 border border-accent/20 mb-8 animate-fade-in">
              <Cpu className="w-4 h-4 text-accent" />
              <span className="text-sm font-medium text-accent">AI + Blockchain Powered</span>
            </div>
            
            <h1 className="text-4xl md:text-6xl lg:text-7xl font-display font-bold mb-6 animate-slide-up">
              Smart Credit Scoring
              <span className="block text-gradient">for the Future</span>
            </h1>
            
            <p className="text-lg md:text-xl text-muted-foreground max-w-2xl mx-auto mb-10 animate-slide-up" style={{ animationDelay: '0.1s' }}>
              Experience next-generation loan automation with AI-driven credit evaluation 
              and blockchain-secured transactions. Get instant decisions, fair rates, 
              and complete transparency.
            </p>
            
            <div className="flex flex-col sm:flex-row gap-4 justify-center animate-slide-up" style={{ animationDelay: '0.2s' }}>
              <Button 
                variant="hero" 
                onClick={() => navigate(user ? '/dashboard' : '/auth?mode=signup')}
                className="group"
              >
                {user ? 'Go to Dashboard' : 'Start Your Application'}
                <ArrowRight className="w-5 h-5 group-hover:translate-x-1 transition-transform" />
              </Button>
              <Button
                variant="hero-outline"
                onClick={() => window.open('/learn-more', '_blank', 'noopener,noreferrer')}
              >
                Learn More
              </Button>
            </div>

            {/* Trust Indicators */}
            <div className="flex flex-wrap justify-center gap-8 mt-16 animate-fade-in" style={{ animationDelay: '0.3s' }}>
              {[
                { icon: Lock, text: 'Bank-Level Security' },
                { icon: CheckCircle2, text: '99.9% Uptime' },
                { icon: Zap, text: 'Instant Processing' },
              ].map((item, i) => (
                <div key={i} className="flex items-center gap-2 text-muted-foreground">
                  <item.icon className="w-5 h-5 text-accent" />
                  <span className="text-sm font-medium">{item.text}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Features Section */}
      <section id="features" className="py-20 bg-secondary/30">
        <div className="container mx-auto px-4">
          <div className="text-center mb-16">
            <h2 className="text-3xl md:text-4xl font-display font-bold mb-4">
              Why Choose CrediMate?
            </h2>
            <p className="text-muted-foreground max-w-2xl mx-auto">
              Our platform combines cutting-edge technology with financial expertise 
              to deliver the best lending experience.
            </p>
          </div>

          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
            {features.map((feature, i) => (
              <div 
                key={i}
                className="group p-6 bg-card rounded-2xl border border-border hover:border-accent/50 transition-all duration-300 hover:shadow-lg hover:shadow-accent/5"
              >
                <div className="w-12 h-12 rounded-xl bg-accent/10 flex items-center justify-center mb-4 group-hover:bg-accent/20 transition-colors">
                  <feature.icon className="w-6 h-6 text-accent" />
                </div>
                <h3 className="text-lg font-display font-semibold mb-2">{feature.title}</h3>
                <p className="text-muted-foreground text-sm">{feature.description}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section id="how-it-works" className="py-20">
        <div className="container mx-auto px-4">
          <div className="text-center mb-16">
            <h2 className="text-3xl md:text-4xl font-display font-bold mb-4">
              How It Works
            </h2>
            <p className="text-muted-foreground max-w-2xl mx-auto">
              Get your loan approved in four simple steps with our streamlined process.
            </p>
          </div>

          <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-8">
            {steps.map((step, i) => (
              <div key={i} className="relative">
                {i < steps.length - 1 && (
                  <div className="hidden lg:block absolute top-8 left-full w-full h-0.5 bg-gradient-to-r from-accent/50 to-transparent" />
                )}
                <div className="text-center">
                  <div className="w-16 h-16 rounded-2xl bg-gradient-accent text-accent-foreground font-display font-bold text-xl flex items-center justify-center mx-auto mb-4 shadow-lg shadow-accent/30">
                    {step.step}
                  </div>
                  <h3 className="text-lg font-display font-semibold mb-2">{step.title}</h3>
                  <p className="text-muted-foreground text-sm">{step.description}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA Section */}
      <section className="py-20 bg-gradient-hero text-primary-foreground">
        <div className="container mx-auto px-4 text-center">
          <h2 className="text-3xl md:text-4xl font-display font-bold mb-4">
            Ready to Get Started?
          </h2>
          <p className="text-primary-foreground/80 max-w-2xl mx-auto mb-8">
            Join thousands of users who have already transformed their lending experience 
            with our AI-powered platform.
          </p>
          <Button 
            variant="hero" 
            className="bg-accent text-accent-foreground hover:bg-accent/90"
            onClick={() => navigate(user ? '/dashboard' : '/auth?mode=signup')}
          >
            {user ? 'Go to Dashboard' : 'Create Free Account'}
            <ArrowRight className="w-5 h-5" />
          </Button>
        </div>
      </section>

      {/* Footer */}
      <footer className="py-12 border-t border-border">
        <div className="container mx-auto px-4">
          <div className="flex flex-col md:flex-row justify-between items-center gap-4">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-lg bg-gradient-accent flex items-center justify-center">
                <span className="text-accent-foreground font-display font-bold text-sm">CM</span>
              </div>
              <span className="font-display font-bold text-foreground">CrediMate</span>
            </div>
            <p className="text-sm text-muted-foreground">
              © 2024 CrediMate. All rights reserved.
            </p>
          </div>
        </div>
      </footer>
    </div>
  );
}
