import LegalPage, { H2, P, Ul } from '../components/LegalPage'

export default function Privacy() {
  return (
    <LegalPage title="Privacy Policy" effectiveDate="December 30, 2026">
      <P>ApplyMate, operated by Rama Sai Kiran Medam ("we," "our," "us").</P>
      <P>This Policy explains how we collect, use, and protect your data.</P>

      <H2>1. Information We Collect</H2>
      <Ul>
        <li>Profile data: name, email, phone, skills, experience, role preference, location.</li>
        <li>Country you select at signup, used to set your plan currency.</li>
        <li>Resume, application history and referral source, if you give one.</li>
        <li>WhatsApp number and booking time, for 1:1 sessions.</li>
        <li>Payment records from Razorpay. We never see your full card details.</li>
        <li>Usage data: pages visited and actions taken on the site.</li>
      </Ul>

      <H2>2. How We Use Your Data</H2>
      <Ul>
        <li>We use AI to search for jobs matching your profile, including your experience, location and skills.</li>
        <li>Apply to jobs on your behalf for Pro and Max Pro plans.</li>
        <li>Run resume reviews and mock interviews you book.</li>
        <li>Send application updates and plan reminders.</li>
        <li>Process payments and refunds, prevent abuse and improve the Service.</li>
      </Ul>
      <P>By using ApplyMate, you consent to this processing, including the use of AI. You can withdraw consent by emailing us or deleting your account. We may then be unable to provide the Service.</P>

      <H2>3. Data Sharing</H2>
      <P>We never sell your data. Our team accesses it to provide the Service. We also share it with:</P>
      <Ul>
        <li>Employers and their career portals, when we apply on your behalf.</li>
        <li>Razorpay, for payments.</li>
        <li>Service providers for hosting, database and email, such as Supabase, Vercel and Resend.</li>
        <li>Google, for website analytics and Google Meet sessions.</li>
        <li>WhatsApp, to send session links.</li>
        <li>Authorities, when the law requires it.</li>
      </Ul>

      <H2>4. Cookies and Analytics</H2>
      <P>We use browser storage to keep you signed in and remember preferences. Google Analytics uses cookies to measure site usage. You can block or delete cookies in your browser.</P>

      <H2>5. Storage, Security and Retention</H2>
      <P>We protect your data with encryption and access controls. No system is 100% secure.</P>
      <P>We keep data while your account is active, and longer only where needed for legal, tax or dispute reasons.</P>
      <P>ApplyMate is operated from India. Your data may be processed in India and in other countries where our providers operate.</P>

      <H2>6. Your Rights</H2>
      <Ul>
        <li>Request a copy or correction of your data.</li>
        <li>Request account and data deletion. We process this within 2 days, except data we must keep by law.</li>
        <li>Depending on where you live, you may object to or restrict processing, or complain to your data protection authority.</li>
      </Ul>

      <H2>7. Children's Privacy</H2>
      <P>Our Service is for users 18 and older. We don't knowingly collect data from minors.</P>

      <H2>8. Changes to This Policy</H2>
      <P>We may update this Policy. Material changes will be notified to you.</P>

      <H2>9. Contact and Grievances</H2>
      <P>Rama Sai Kiran Medam<br />support@applymate.in</P>
    </LegalPage>
  )
}
