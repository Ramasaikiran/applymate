import LegalPage, { H2, P, Ul } from '../components/LegalPage'

export default function Terms() {
  return (
    <LegalPage title="Terms and Conditions" effectiveDate="January 2, 2027">
      <P>ApplyMate is operated by Rama Sai Kiran Medam ("we," "our," "us").</P>
      <P>By using ApplyMate, you agree to these Terms, our Privacy Policy and our Refund and Cancellation Policy.</P>

      <H2>1. Our Service</H2>
      <P>We help job seekers apply to relevant jobs faster.</P>
      <Ul>
        <li><strong>Free:</strong> Matched job feed. You apply yourself and can track up to 30 applications a month.</li>
        <li><strong>Basic:</strong> Daily matched job feed with unlimited applications. You apply yourself.</li>
        <li><strong>Pro:</strong> Our team applies for you on official company career portals.</li>
        <li><strong>Max Pro:</strong> Everything in Pro, plus resume rewrite and interview support.</li>
        <li><strong>Add-ons:</strong> Live 1:1 resume review and mock interview, paid once and non-refundable.</li>
      </Ul>

      <H2>2. Use of AI</H2>
      <P>We use AI to search for jobs that fit your profile. It uses profile details such as your experience, location and skills.</P>
      <P>By using ApplyMate, you consent to this use of AI.</P>

      <H2>3. Daily Applications</H2>
      <P>On Pro and Max Pro, we aim for 8 to 10 applications per day, based on how jobs match your experience, location and skills.</P>
      <P>This is a target, not a guarantee. The number may be lower when fewer suitable jobs are available.</P>
      <P>For example, if you choose only one location and there are not enough matching jobs there, you may receive fewer applications.</P>

      <H2>4. How We Apply On Your Behalf</H2>
      <Ul>
        <li>You authorize us to submit applications using your profile and resume.</li>
        <li>Applications go only through official career portals. We do not use bots or bulk-apply tools.</li>
        <li>We apply when a job matches your industry, skills, experience and location.</li>
        <li>We never ask for your job portal or email passwords.</li>
        <li>Screened jobs, both applied and skipped, are shown in your dashboard.</li>
      </Ul>

      <H2>5. Eligibility and Account</H2>
      <P>You must be 18 or older. Provide accurate information and keep your login details confidential.</P>

      <H2>6. Your Responsibilities</H2>
      <Ul>
        <li>Keep your profile, resume and preferences accurate and up to date.</li>
        <li>Check your dashboard and respond to verification requests.</li>
        <li>Do not create fake or duplicate accounts or interfere with platform security.</li>
      </Ul>

      <H2>7. Payments, Cancellation and Refunds</H2>
      <P>Paid plans are one-time payments for 7 or 30 days, made in advance through Razorpay. There is no auto-renewal.</P>
      <P>You are charged in the currency of the country selected at signup (INR for India).</P>
      <P>Because there is no auto-renewal, your plan ends on its own when the period is over. You can also withdraw early. Refunds, processing fees and exceptions follow our Refund and Cancellation Policy.</P>

      <H2>8. No Guarantee of Results</H2>
      <P>We do not guarantee interviews, callbacks or job offers.</P>

      <H2>9. Your Data and Content</H2>
      <P>You own your resume and profile data. You can request deletion by emailing support@applymate.in.</P>
      <P>We protect your data with encryption, but no system is completely secure.</P>

      <H2>10. Intellectual Property</H2>
      <P>The platform's content and code belong to us. Do not copy or reverse-engineer them.</P>

      <H2>11. Termination</H2>
      <P>We may suspend accounts that break these Terms. Refunds follow our Refund and Cancellation Policy.</P>
      <P>We may update these Terms. We will notify you of material changes.</P>

      <H2>12. Limitation of Liability</H2>
      <P>We are not liable for indirect damages, including missed job opportunities.</P>

      <H2>13. Governing Law</H2>
      <P>The laws of India govern these Terms, wherever you live. Disputes go to the courts of Hyderabad, Telangana. This does not remove consumer rights the law gives you where you live.</P>

      <H2>14. Contact</H2>
      <P>support@applymate.in</P>
    </LegalPage>
  )
}
