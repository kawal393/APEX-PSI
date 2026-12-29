import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { HelmetProvider } from "react-helmet-async";
import { ScrollToTop } from "@/components/ScrollToTop";
import { AuthProvider } from "@/contexts/AuthContext";
import ProtectedRoute from "@/components/auth/ProtectedRoute";
import Index from "./pages/Index";
import Products from "./pages/Products";
import Pricing from "./pages/Pricing";
import CryptoCheckout from "./pages/CryptoCheckout";
import Upgrade from "./pages/Upgrade";

import NotFound from "./pages/NotFound";
import OAuthConsent from "./pages/OAuthConsent";
import PrivacyPolicy from "./pages/PrivacyPolicy";
import TermsOfService from "./pages/TermsOfService";
import CookiePolicy from "./pages/CookiePolicy";
import Auth from "./pages/Auth";
import Dashboard from "./pages/Dashboard";
import ResetPassword from "./pages/ResetPassword";
import Partner from "./pages/Partner";
import PartnerDashboard from "./pages/PartnerDashboard";
import Engine from "./pages/Engine";
import Corrections from "./pages/Corrections";
import Licensing from "./pages/Licensing";
import Disclaimers from "./pages/Disclaimers";
import Architecture from "./pages/Architecture";
import SDK from "./pages/SDK";
import Compare from "./pages/Compare";
import Verify from "./pages/Verify";
import Questions from "./pages/Questions";
import VerifyAny from "./pages/VerifyAny";
import Fwc from "./pages/Fwc";
import HelloPsi from "./pages/HelloPsi";
import Playground from "./pages/Playground";
import BadgePage from "./pages/Badge";
import FreeAssessment from "./pages/FreeAssessment";
import Regulations from "./pages/Regulations";
import ScoreCard from "./pages/ScoreCard";
import EmbedCountdown from "./pages/EmbedCountdown";
import EmbedPulse from "./pages/EmbedPulse";
import Lattice from "./pages/Lattice";
import Admin from "./pages/Admin";
import Master from "./pages/Master";
import SiloDashboard from "./pages/SiloDashboard";
import Protocol from "./pages/Protocol";
import Ecosystem from "./pages/Ecosystem";
import Verticals from "./pages/Verticals";
import OperateAtScale from "./pages/OperateAtScale";
import Registry from "./pages/Registry";
import SubmissionKit from "./pages/SubmissionKit";
import IETFDraft from "./pages/IETFDraft";
import Drafts from "./pages/Drafts";
import Pilot from "./pages/Pilot";
import AgentPaymentRecipe from "./pages/AgentPaymentRecipe";
import FirebreakGate from "./pages/FirebreakGate";
import Commence from "./pages/Commence";
import Paper from "./pages/Paper";
import Notary from "./pages/Notary";
import Explorer from "./pages/Explorer";
import Receipt from "./pages/Receipt";
import VendorCheck from "./pages/VendorCheck";
import LiveLedger from "./pages/LiveLedger";
import Tribunal from "./pages/Tribunal";
import Governance from "./pages/Governance";
import Research from "./pages/Research";
import Standards from "./pages/Standards";

import Landscape from "./pages/Landscape";
import PatentPledge from "./pages/PatentPledge";
import API from "./pages/API";
import Challenge from "./pages/Challenge";
import Pramaan from "./pages/Pramaan";
import UniversalSeal from "./pages/UniversalSeal";
import EmbedSeal from "./pages/EmbedSeal";
import Forge from "./pages/Forge";
import Standard from "./pages/Standard";
import Spec from "./pages/Spec";
import Specs from "./pages/Specs";
import Conformance from "./pages/Conformance";
import License from "./pages/License";
import Header from "./pages/Header";
import Foundation from "./pages/Foundation";
import EUAIAct from "./pages/EUAIAct";
import InBand from "./pages/InBand";
import Robustness from "./pages/Robustness";
import EUCode from "./pages/EUCode";
import EUSection1Evidence from "./pages/EUSection1Evidence";
import Hardening from "./pages/Hardening";
import Quantum from "./pages/Quantum";
import Articles from "./pages/Articles";
import Article from "./pages/Article";
import AGILedger from "./pages/AGILedger";
import ModelRegistry from "./pages/ModelRegistry";
import Regulator from "./pages/Regulator";
import Cite from "./pages/Cite";
import WitnessWall from "./pages/WitnessWall";
import ImpactWall from "./pages/ImpactWall";
import Timeline from "./pages/Timeline";
import Gallery from "./pages/Gallery";
import Integrations from "./pages/Integrations";
import UniversalLedger from "./pages/UniversalLedger";
import Witness from "./pages/Witness";
import AgentReceipts from "./pages/AgentReceipts";
import EvidenceConsole from "./pages/EvidenceConsole";
import MediaProvenance from "./pages/MediaProvenance";
import Partners from "./pages/Partners";
import ConnectAI from "./pages/ConnectAI";
import LiveStream from "./pages/LiveStream";
import StandardsPortfolio from "./pages/StandardsPortfolio";
import PSI05 from "./pages/PSI05";
import MCP from "./pages/MCP";
import EnforcementWatch from "./pages/EnforcementWatch";
import SealedMemory from "./pages/SealedMemory";
import Founding from "./pages/Founding";
import FoundingAdmin from "./pages/FoundingAdmin";
import Reference from "./pages/Reference";
import DeclarationPage from "./pages/Declaration";
import Genesis from "./pages/Genesis";
import Case001 from "./pages/Case001";
import Case002 from "./pages/Case002";
import Case003 from "./pages/Case003";
import Mandate from "./pages/Mandate";
import ReceivingDoor from "./pages/ReceivingDoor";
import BreachPack from "./pages/BreachPack";
import ConnectAIButton from "@/components/ConnectAIButton";
import CookieConsent from "@/components/CookieConsent";




import ExitIntentPopup from "@/components/ExitIntentPopup";
import FeedbackWidget from "@/components/FeedbackWidget";
import CanonicalDomainRedirect from "@/components/CanonicalDomainRedirect";
import HomeLaunchRedirect from "@/components/HomeLaunchRedirect";
import { usePageTracker } from "@/hooks/use-page-tracker";

const queryClient = new QueryClient();

function PageTracker() {
  usePageTracker();
  return null;
}

const App = () => (
  <HelmetProvider>
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <Toaster />
        <Sonner />
        <BrowserRouter>
          <AuthProvider>
            <CanonicalDomainRedirect />
            <ScrollToTop />
            <PageTracker />
            <Routes>
              <Route path="/" element={<Index />} />
              <Route path="/index" element={<HomeLaunchRedirect />} />
              <Route path="/index.html" element={<HomeLaunchRedirect />} />
              <Route path="/products" element={<Products />} />
              <Route path="/pricing" element={<Pricing />} />
              <Route path="/crypto" element={<CryptoCheckout />} />
              <Route path="/crypto/:ref" element={<CryptoCheckout />} />
              <Route path="/upgrade" element={<Upgrade />} />

              <Route path="/integrations" element={<Integrations />} />
              <Route path="/ledger" element={<UniversalLedger />} />
              <Route path="/witness" element={<Witness />} />
              <Route path="/agent" element={<AgentReceipts />} />
              <Route path="/console" element={<EvidenceConsole />} />
              <Route path="/media" element={<MediaProvenance />} />
              <Route path="/ledger/*" element={<UniversalLedger />} />
              <Route path="/partners" element={<Partners />} />
              <Route path="/home" element={<Index />} />

              <Route path="/auth" element={<Auth />} />
              <Route path="/reset-password" element={<ResetPassword />} />
              <Route
                path="/dashboard"
                element={
                  <ProtectedRoute>
                    <Dashboard />
                  </ProtectedRoute>
                }
              />
              <Route path="/protocol" element={<Protocol />} />
              <Route path="/methodology" element={<Navigate to="/protocol" replace />} />
              <Route path="/constitution" element={<Navigate to="/protocol#constitution" replace />} />
              <Route path="/ecosystem" element={<Ecosystem />} />
              <Route path="/verticals" element={<Verticals />} />
              <Route path="/operate" element={<OperateAtScale />} />
              <Route path="/cloud" element={<Navigate to="/operate" replace />} />
              <Route path="/create" element={<Navigate to="/seal" replace />} />
              <Route path="/engine" element={<Engine />} />
                            <Route path="/corrections" element={<Corrections />} />
                            <Route path="/disclaimers" element={<Disclaimers />} />
              <Route path="/notary" element={<Notary />} />
              <Route path="/explorer" element={<Explorer />} />
              <Route path="/live" element={<LiveLedger />} />
              <Route path="/architecture" element={<Architecture />} />
              <Route path="/sdk" element={<SDK />} />
              <Route path="/compare" element={<Compare />} />
              <Route path="/verify" element={<Verify />} />
              <Route path="/questions" element={<Questions />} />
              <Route path="/verify-any" element={<VerifyAny />} />
              <Route path="/fwc" element={<Fwc />} />
              <Route path="/hello-psi" element={<HelloPsi />} />
              <Route path="/playground" element={<Playground />} />
              <Route path="/badge" element={<BadgePage />} />
              <Route path="/assess" element={<FreeAssessment />} />
              <Route path="/regulations" element={<Regulations />} />
              <Route path="/score/:shareId" element={<ScoreCard />} />
              <Route path="/embed/countdown" element={<EmbedCountdown />} />
              <Route path="/embed/pulse/:id" element={<EmbedPulse />} />
              <Route path="/lattice" element={<Lattice />} />
              <Route
                path="/admin"
                element={
                  <ProtectedRoute>
                    <Admin />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/master"
                element={
                  <ProtectedRoute>
                    <Master />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/silo"
                element={
                  <ProtectedRoute>
                    <SiloDashboard />
                  </ProtectedRoute>
                }
              />
              <Route path="/registry" element={<Registry />} />
              <Route path="/registry/check" element={<VendorCheck />} />
              <Route path="/r/:hash" element={<Receipt />} />
              <Route path="/submission-kit" element={<SubmissionKit />} />
              <Route path="/draft" element={<IETFDraft />} />
              <Route path="/drafts" element={<Drafts />} />
              <Route path="/pilot" element={<Pilot />} />
              <Route path="/recipe/agent-payment" element={<AgentPaymentRecipe />} />
              <Route path="/firebreak" element={<FirebreakGate />} />
              <Route path="/commence" element={<Commence />} />
              <Route path="/acts/:actId" element={<Commence />} />
              <Route path="/paper" element={<Paper />} />
              <Route
                path="/tribunal"
                element={
                  <ProtectedRoute>
                    <Tribunal />
                  </ProtectedRoute>
                }
              />
              <Route path="/governance" element={<Governance />} />
              <Route path="/research" element={<Research />} />
              <Route path="/standards" element={<Standards />} />
              <Route path="/standards/psi-05" element={<PSI05 />} />
              <Route path="/portfolio" element={<StandardsPortfolio />} />
              <Route path="/connect" element={<ConnectAI />} />
              <Route path="/stream" element={<LiveStream />} />
              
              <Route path="/landscape" element={<Landscape />} />
              <Route path="/pledge" element={<PatentPledge />} />
              <Route path="/api" element={<API />} />
              <Route path="/mcp" element={<MCP />} />
              <Route path="/challenge" element={<Challenge />} />
              <Route path="/enforcement-watch" element={<EnforcementWatch />} />
              <Route path="/sealed-memory" element={<SealedMemory />} />
              <Route path="/founding" element={<Founding />} />
              <Route path="/licensing" element={<Licensing />} />
              <Route path="/founding/admin" element={<ProtectedRoute><FoundingAdmin /></ProtectedRoute>} />
              <Route path="/founding/*" element={<Navigate to="/founding" replace />} />
              <Route path="/reference" element={<Reference />} />
              <Route path="/declaration" element={<DeclarationPage />} />
              <Route path="/genesis" element={<Genesis />} />
              <Route path="/case-001" element={<Case001 />} />
              <Route path="/case-002" element={<Case002 />} />
              <Route path="/case-003" element={<Case003 />} />
              <Route path="/mandate" element={<Mandate />} />
              <Route path="/gate" element={<ReceivingDoor />} />
              <Route path="/breach-pack" element={<BreachPack />} />
              <Route path="/checkout-gate" element={<Navigate to="/gate" replace />} />
              <Route path="/pramaan" element={<Pramaan />} />
              <Route path="/seal" element={<UniversalSeal />} />
              <Route path="/embed/seal" element={<EmbedSeal />} />
              <Route path="/forge" element={<Forge />} />
              <Route path="/standard" element={<Standard />} />
              <Route path="/spec" element={<Spec />} />
              <Route path="/specs" element={<Specs />} />
              <Route path="/conformance" element={<Conformance />} />
              <Route path="/license" element={<License />} />
              <Route path="/header" element={<Header />} />
              <Route path="/foundation" element={<Foundation />} />
              <Route path="/eu-ai-act" element={<EUAIAct />} />
              <Route path="/inband" element={<InBand />} />
              <Route path="/robustness" element={<Robustness />} />
              <Route path="/eu-code" element={<EUCode />} />
              <Route path="/eu-section-1-evidence" element={<EUSection1Evidence />} />
              <Route path="/hardening" element={<Hardening />} />
              <Route path="/quantum" element={<Quantum />} />
              <Route path="/articles" element={<Articles />} />
              <Route path="/articles/:slug" element={<Article />} />
              <Route path="/agi-ledger" element={<AGILedger />} />
              <Route path="/models" element={<ModelRegistry />} />
              <Route path="/regulator" element={<Regulator />} />
              <Route path="/cite" element={<Cite />} />
              <Route path="/witness-wall" element={<WitnessWall />} />
              <Route path="/impact" element={<ImpactWall />} />
              <Route path="/timeline" element={<Timeline />} />
              <Route path="/gallery" element={<Gallery />} />
              
              
              
              <Route path="/partner" element={<Partner />} />
              <Route
                path="/partner/dashboard"
                element={
                  <ProtectedRoute>
                    <PartnerDashboard />
                  </ProtectedRoute>
                }
              />
              <Route path="/privacy" element={<PrivacyPolicy />} />
              <Route path="/terms" element={<TermsOfService />} />
              <Route path="/cookies" element={<CookiePolicy />} />
              <Route path="/.lovable/oauth/consent" element={<OAuthConsent />} />
              {/* ADD ALL CUSTOM ROUTES ABOVE THE CATCH-ALL "*" ROUTE */}
              <Route path="*" element={<NotFound />} />
            </Routes>
            <ConnectAIButton />
            <CookieConsent />
            <ExitIntentPopup />
            <FeedbackWidget />
          </AuthProvider>
        </BrowserRouter>
      </TooltipProvider>
    </QueryClientProvider>
  </HelmetProvider>
);

export default App;
