// Live sessions (Mock Interview, Resume Review) run Monday to Saturday,
// 10:00 AM to 8:00 PM IST. The last start is 7:00 PM IST so a one-hour
// session ends by 8:00 PM. Keep in sync with _validate_mock_interview_start
// in supabase/migrations/20261220010000_resume_review_scheduling.sql.
const IST_OFFSET_MIN = 330
const FIRST_START_MIN = 10 * 60
const LAST_START_MIN = 19 * 60

export function isSessionTime(d: Date): boolean {
  const ist = new Date(d.getTime() + IST_OFFSET_MIN * 60_000)
  if (ist.getUTCDay() === 0) return false // Sunday
  const minutes = ist.getUTCHours() * 60 + ist.getUTCMinutes()
  return minutes >= FIRST_START_MIN && minutes <= LAST_START_MIN
}
