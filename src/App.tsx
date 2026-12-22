import { Suspense, lazy } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'
import ProtectedRoute from './components/ProtectedRoute'
import AdminRoute from './components/AdminRoute'
import RecruiterRoute from './components/RecruiterRoute'
import Landing        from './pages/Landing'
import NotFound       from './pages/NotFound'
import RouteMeta      from './components/RouteMeta'

const AuthCallback   = lazy(() => import('./pages/AuthCallback'))
const CheckInbox     = lazy(() => import('./pages/CheckInbox'))
const Dashboard      = lazy(() => import('./pages/Dashboard'))
const Profile        = lazy(() => import('./pages/Profile'))
const ForgotPassword = lazy(() => import('./pages/ForgotPassword'))
const Onboarding     = lazy(() => import('./pages/Onboarding'))
const ResetPassword  = lazy(() => import('./pages/ResetPassword'))
const SignIn         = lazy(() => import('./pages/SignIn'))
const SignUp         = lazy(() => import('./pages/SignUp'))
const Subscription   = lazy(() => import('./pages/Subscription'))
const MockInterview  = lazy(() => import('./pages/MockInterview'))
const ResumeReview   = lazy(() => import('./pages/ResumeReview'))
const About          = lazy(() => import('./pages/About'))
const Contact        = lazy(() => import('./pages/Contact'))
const Terms          = lazy(() => import('./pages/Terms'))
const Privacy        = lazy(() => import('./pages/Privacy'))
const RefundPolicy   = lazy(() => import('./pages/RefundPolicy'))
const Status          = lazy(() => import('./pages/Status'))
const AdminDashboard      = lazy(() => import('./pages/admin/AdminDashboard'))
const AdminLogin          = lazy(() => import('./pages/admin/AdminLogin'))
const AdminUsers          = lazy(() => import('./pages/admin/AdminUsers'))
const AdminUserDetail     = lazy(() => import('./pages/admin/AdminUserDetail'))
const AdminJobs = lazy(() => import('./pages/admin/AdminJobs'))
const AdminRecruiters = lazy(() => import('./pages/admin/AdminRecruiters'))
const AdminJobApprovals = lazy(() => import('./pages/admin/AdminJobApprovals'))
const RecruiterApply = lazy(() => import('./pages/recruiter/RecruiterApply'))
const RecruiterPending = lazy(() => import('./pages/recruiter/RecruiterPending'))
const RecruiterCandidates = lazy(() => import('./pages/recruiter/RecruiterCandidates'))
const RecruiterCandidateProfile = lazy(() => import('./pages/recruiter/RecruiterCandidateProfile'))
const RecruiterJobs = lazy(() => import('./pages/recruiter/RecruiterJobs'))
const AdminHackathons     = lazy(() => import('./pages/admin/AdminHackathons'))
const AdminSubscriptions  = lazy(() => import('./pages/admin/AdminSubscriptions'))
const AdminMockInterviews = lazy(() => import('./pages/admin/AdminMockInterviews'))
const AdminResumeReviews  = lazy(() => import('./pages/admin/AdminResumeReviews'))
const AdminAnalytics      = lazy(() => import('./pages/admin/AdminAnalytics'))
const AdminActivityLog    = lazy(() => import('./pages/admin/AdminActivityLog'))
const AdminStatus         = lazy(() => import('./pages/admin/AdminStatus'))

export default function App() {
  return (
    <Suspense fallback={null}>
      <RouteMeta />
      <Routes>
        <Route path="/"                element={<Landing />} />
        <Route path="/about"           element={<About />} />
        <Route path="/contact"         element={<Contact />} />
        <Route path="/terms"           element={<Terms />} />
        <Route path="/privacy"         element={<Privacy />} />
        <Route path="/refund-policy"   element={<RefundPolicy />} />
 <Route path="/status"          element={<Status />} />
        <Route path="/sign-up"         element={<SignUp />} />
        <Route path="/sign-in"         element={<SignIn />} />
        <Route path="/check-inbox"     element={<CheckInbox />} />
        <Route path="/forgot-password" element={<ForgotPassword />} />
        <Route path="/reset-password"  element={<ResetPassword />} />
        <Route path="/auth/callback"   element={<AuthCallback />} />
        <Route path="/subscription"    element={<ProtectedRoute><Subscription /></ProtectedRoute>} />
        <Route path="/mock-interview"  element={<ProtectedRoute><MockInterview /></ProtectedRoute>} />
        <Route path="/resume-review"   element={<ProtectedRoute><ResumeReview /></ProtectedRoute>} />
        <Route path="/onboarding"      element={<ProtectedRoute><Onboarding /></ProtectedRoute>} />
        <Route path="/dashboard"       element={<ProtectedRoute requireSub><Dashboard /></ProtectedRoute>} />
        <Route path="/profile"         element={<ProtectedRoute requireSub><Profile /></ProtectedRoute>} />
        <Route path="/recruiter/apply" element={<RecruiterRoute require="applicant"><RecruiterApply /></RecruiterRoute>} />
        <Route path="/recruiter/pending" element={<RecruiterRoute require="applicant"><RecruiterPending /></RecruiterRoute>} />
        <Route path="/recruiter" element={<RecruiterRoute><RecruiterCandidates /></RecruiterRoute>} />
        <Route path="/recruiter/candidates/:id" element={<RecruiterRoute><RecruiterCandidateProfile /></RecruiterRoute>} />
        <Route path="/recruiter/jobs" element={<RecruiterRoute><RecruiterJobs /></RecruiterRoute>} />
        <Route path="/admin/login"     element={<AdminLogin />} />
        <Route path="/admin"           element={<AdminRoute><AdminDashboard /></AdminRoute>} />
        <Route path="/admin/users"     element={<AdminRoute><AdminUsers /></AdminRoute>} />
        <Route path="/admin/users/:id" element={<AdminRoute><AdminUserDetail /></AdminRoute>} />
        <Route path="/admin/jobs" element={<AdminRoute><AdminJobs /></AdminRoute>} />
        <Route path="/admin/recruiters" element={<AdminRoute><AdminRecruiters /></AdminRoute>} />
        <Route path="/admin/job-approvals" element={<AdminRoute><AdminJobApprovals /></AdminRoute>} />
        <Route path="/admin/hackathons" element={<AdminRoute><AdminHackathons /></AdminRoute>} />
        <Route path="/admin/subscriptions" element={<AdminRoute><AdminSubscriptions /></AdminRoute>} />
        <Route path="/admin/mock-interviews" element={<AdminRoute><AdminMockInterviews /></AdminRoute>} />
        <Route path="/admin/resume-reviews" element={<AdminRoute><AdminResumeReviews /></AdminRoute>} />
        <Route path="/admin/analytics"     element={<AdminRoute><AdminAnalytics /></AdminRoute>} />
        <Route path="/admin/activity"      element={<AdminRoute><AdminActivityLog /></AdminRoute>} />
 <Route path="/admin/status"        element={<AdminRoute><AdminStatus /></AdminRoute>} />
        <Route path="*"                element={<NotFound />} />
      </Routes>
    </Suspense>
  )
}
