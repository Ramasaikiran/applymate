import LegalPage, { H2, H3, P, Ul } from '../components/LegalPage'

export default function RefundPolicy() {
  return (
    <LegalPage title="Refund and Cancellation Policy" effectiveDate="January 2, 2027">
      <P>ApplyMate, operated by Rama Sai Kiran Medam ("we," "us," "our").</P>
      <P>By purchasing any paid plan, you agree to this Policy along with our Terms and Privacy Policy.</P>

      <H2>1. Overview</H2>
      <P>ApplyMate is a subscription job application platform for job seekers around the world.</P>
      <Ul>
        <li><strong>Basic:</strong> You apply. We surface a daily matched job feed.</li>
        <li><strong>Pro:</strong> Our team applies for you, official career portals only.</li>
        <li><strong>Max Pro:</strong> Everything in Pro, plus resume rewrite and interview support.</li>
      </Ul>
      <P>All payments are processed via Razorpay. We never store your card or bank details.</P>

      <H2>2. Subscription and Billing</H2>
      <Ul>
        <li>Prices may change. Existing subscribers are notified before any increase.</li>
        <li>Payment is collected upfront for the selected 7-day or 30-day plan.</li>
        <li>Prices are set by the country you select at signup and charged in that country's currency (INR for India; USD, GBP, EUR and others elsewhere). The country cannot be changed after signup.</li>
      </Ul>

      <H2>3. Refund Policy</H2>
      <H3>A. Withdrawal Mid-Plan</H3>
      <P>Refund = (Amount Paid ÷ Plan Length in Days) × Remaining Days − a processing fee of 2.5% of the original INR payment or 4% of the original international payment.</P>
      <P>Days used are billed and non-refundable. A processing fee of 2.5% of the original INR payment or 4% of the original international payment is never refundable.</P>
      <P>Example: a ₹399 plan for 30 days with 15 days used gives ₹199.50 for unused days. After the ₹9.98 fee, you receive ₹189.52.</P>

      <H3>B. Landed a Job Before Plan Ends</H3>
      <P>Once a job offer is on record, we don't refund remaining days. We keep applying for a better offer instead. Refund access is blocked for the rest of that plan.</P>

      <H3>C. Before Any Work Begins</H3>
      <P>Full refund minus a processing fee of 2.5% of the original INR payment or 4% of the original international payment, if we haven't screened a single job yet.</P>

      <H3>D. Technical or Billing Errors</H3>
      <P>Full refunds for verified duplicate charges or unauthorized transactions.</P>

      <H2>4. Refund Processing</H2>
      <P>Refunds go to your original payment method via Razorpay. Takes 5–7 business days.</P>

      <H2>5. How to Request a Refund</H2>
      <P>Email support@applymate.in with your registered email and reason. Requests must be within 30 days of charge.</P>

      <H2>6. Cancellation</H2>
      <P>Plans do not renew automatically, so there is nothing to cancel. There is no lock-in period, and your plan ends on its own at the end of the period. To withdraw early and get a refund for unused days, see Section 3A.</P>

      <H2>7. No Guarantee of Results</H2>
      <P>We don't guarantee interviews or offers. Outcomes depend on factors beyond our control.</P>

      <H2>8. Resume Review and Mock Interview</H2>
      <P>The Live 1:1 Resume Review and the Mock Interview (each ₹99 India / $10 international, plus a non-refundable processing fee of 3% India or 5% international) are one-time purchases and are non-refundable once paid, including if you don't book a slot, don't attend, or ask to cancel. You can change your booked slot up to 24 hours before it starts, at no extra cost. Verified duplicate or unauthorized charges are refunded. Your legal consumer rights are not affected.</P>
    </LegalPage>
  )
}
