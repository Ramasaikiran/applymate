// Validation for the admin "Add/Edit job" form. Pulled out as a pure
// function so it has a fast unit test instead of needing to render
// AdminJobs.tsx for every check.

export interface JobFormInput {
  title: string
  company: string
  location: string | null
  country: string | null
  apply_url: string | null
  role_category: string | null
  job_type: string | null
  work_mode: string | null
  description: string | null
  last_date: string | null
  required_experience_max: number | null
  salary_min: number | null
  salary_max: number | null
  skillsInput: string
}

/** Every field here is required, same spirit as the registration form:
 *  admins must fill the listing in full before it can be saved, draft
 *  or published, so nothing goes live half-described. */
export function validateJobForm(f: JobFormInput): Record<string, string> {
  const e: Record<string, string> = {}

  if (!f.title.trim()) e.title = 'Job title is required.'
  if (!f.company.trim()) e.company = 'Company is required.'
  if (!(f.location ?? '').trim()) e.location = 'Location is required.'
  if (!(f.country ?? '').trim()) e.country = 'Country is required.'
  if (!(f.apply_url ?? '').trim()) e.apply_url = 'Apply URL is required.'
  if (!(f.role_category ?? '').trim()) e.role_category = 'Role category is required.'
  if (!f.job_type) e.job_type = 'Job type is required.'
  if (!f.work_mode) e.work_mode = 'Work mode is required.'
  if (!(f.description ?? '').trim()) e.description = 'Description is required.'
  if (!f.last_date) e.last_date = 'Last date to apply is required.'
  if (f.required_experience_max === null) e.required_experience_max = 'Max experience is required.'
  if (f.salary_min === null) e.salary_min = 'Min salary is required.'
  if (f.salary_max === null) e.salary_max = 'Max salary is required.'
  if (!f.skillsInput.trim()) e.skills = 'At least one required skill is needed.'

  return e
}
