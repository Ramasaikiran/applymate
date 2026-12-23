import { describe, it, expect } from 'vitest'
import { validateJobForm, type JobFormInput } from '../lib/jobForm'

const VALID: JobFormInput = {
  title: 'Software Engineer', company: 'Accenture', location: 'Hyderabad',
  country: 'India', apply_url: 'https://careers.example.com/123', role_category: 'SDE',
  job_type: 'full-time', work_mode: 'hybrid', description: 'Build things.',
  last_date: '2027-01-31', required_experience_max: 5, salary_min: 600000,
  salary_max: 1200000, skillsInput: 'Java, SpringBoot',
}

describe('validateJobForm (unit, black-box)', () => {
  it('passes with every field filled in', () => {
    expect(validateJobForm(VALID)).toEqual({})
  })

  it('requires title and company', () => {
    expect(validateJobForm({ ...VALID, title: '' }).title).toBeTruthy()
    expect(validateJobForm({ ...VALID, company: '  ' }).company).toBeTruthy()
  })

  it('requires location, country, apply URL and role category', () => {
    expect(validateJobForm({ ...VALID, location: null }).location).toBeTruthy()
    expect(validateJobForm({ ...VALID, country: '' }).country).toBeTruthy()
    expect(validateJobForm({ ...VALID, apply_url: null }).apply_url).toBeTruthy()
    expect(validateJobForm({ ...VALID, role_category: '' }).role_category).toBeTruthy()
  })

  it('requires job type and work mode to be chosen', () => {
    expect(validateJobForm({ ...VALID, job_type: null }).job_type).toBeTruthy()
    expect(validateJobForm({ ...VALID, work_mode: null }).work_mode).toBeTruthy()
  })

  it('requires description, last date, and max experience', () => {
    expect(validateJobForm({ ...VALID, description: '' }).description).toBeTruthy()
    expect(validateJobForm({ ...VALID, last_date: null }).last_date).toBeTruthy()
    expect(validateJobForm({ ...VALID, required_experience_max: null }).required_experience_max).toBeTruthy()
  })

  it('requires both salary bounds and at least one skill', () => {
    expect(validateJobForm({ ...VALID, salary_min: null }).salary_min).toBeTruthy()
    expect(validateJobForm({ ...VALID, salary_max: null }).salary_max).toBeTruthy()
    expect(validateJobForm({ ...VALID, skillsInput: '   ' }).skills).toBeTruthy()
  })

  it('allows required_experience_max of 0 (not a falsy-blocked value)', () => {
    expect(validateJobForm({ ...VALID, required_experience_max: 0 }).required_experience_max).toBeUndefined()
  })
})
