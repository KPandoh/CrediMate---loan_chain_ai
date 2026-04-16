import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import { AuthProvider } from "@/hooks/useAuth";
import Index from "./pages/Index";
import Auth from "./pages/Auth";
import Dashboard from "./pages/Dashboard";
import KYCUpload from "./pages/KYCUpload";
import FinancialDetails from "./pages/FinancialDetails";
import LoanApplication from "./pages/LoanApplication";
import ApplicationDetails from "./pages/ApplicationDetails";
import AdminDashboard from "./pages/AdminDashboard";
import LearnMore from "./pages/LearnMore";
import NotFound from "./pages/NotFound";

const queryClient = new QueryClient();

const App = () => (
  <QueryClientProvider client={queryClient}>
    <AuthProvider>
      <TooltipProvider>
        <Toaster />
        <Sonner />
        <BrowserRouter>
          <Routes>
            <Route path="/" element={<Index />} />
            <Route path="/auth" element={<Auth />} />
            <Route path="/dashboard" element={<Dashboard />} />
            <Route path="/kyc" element={<KYCUpload />} />
            <Route path="/financial-details" element={<FinancialDetails />} />
            <Route path="/apply" element={<LoanApplication />} />
            <Route path="/application/:id" element={<ApplicationDetails />} />
            <Route path="/admin" element={<AdminDashboard />} />
            <Route path="/learn-more" element={<LearnMore />} />
            <Route path="*" element={<NotFound />} />
          </Routes>
        </BrowserRouter>
      </TooltipProvider>
    </AuthProvider>
  </QueryClientProvider>
);

export default App;
