import { describe, it, expect } from 'vitest'
import fs from 'node:fs'
import path from 'node:path'
import { isJobEligibleByExperience } from '../lib/jobMatching'

// ── Unit / black-box: only inputs and outputs of the rule matter here. ──
describe('isJobEligibleByExperience (unit, black-box)', () => {
  it('bug regression: a 14-year professional is NOT shown an internship', () => {
    const internship = { job_type: 'internship', required_experience_min: 0, required_experience_max: null }
    expect(isJobEligibleByExperience(internship, 14)).toBe(false)
  })

  it('a fresher (0 years) IS shown an internship', () => {
    const internship = { job_type: 'internship', required_experience_min: 0, required_experience_max: null }
    expect(isJobEligibleByExperience(internship, 0)).toBe(true)
    expect(isJobEligibleByExperience(internship, null)).toBe(true)
  })

  it('a 1-year grad still counts as internship-eligible, 1.5 years does not', () => {
    const internship = { job_type: 'internship', required_experience_min: 0, required_experience_max: null }
    expect(isJobEligibleByExperience(internship, 1)).toBe(true)
    expect(isJobEligibleByExperience(internship, 1.5)).toBe(false)
  })

  it('full-time roles respect required_experience_min and _max as a range', () => {
    const midLevel = { job_type: 'full-time', required_experience_min: 3, required_experience_max: 6 }
    expect(isJobEligibleByExperience(midLevel, 2)).toBe(false)
    expect(isJobEligibleByExperience(midLevel, 3)).toBe(true)
    expect(isJobEligibleByExperience(midLevel, 6)).toBe(true)
    expect(isJobEligibleByExperience(midLevel, 7)).toBe(false)
  })

  it('a role with no max experience set stays open to senior candidates', () => {
    const senior = { job_type: 'full-time', required_experience_min: 8, required_experience_max: null }
    expect(isJobEligibleByExperience(senior, 14)).toBe(true)
  })
})

// ── Integration / white-box: the live SQL must carry the same rule. ──
describe('get_eligible_jobs SQL (integration, white-box regression guard)', () => {
  const sql = fs.readFileSync(
    path.resolve(__dirname, '../../supabase/migrations/20261223000000_fix_experience_matching.sql'),
    'utf-8'
  )

  it('fetches the caller years_experience from professional_details', () => {
    expect(sql).toContain('professional_details')
    expect(sql).toContain('v_years_experience')
  })

  it('enforces the required_experience_min/max range', () => {
    expect(sql).toContain('v_years_experience >= coalesce(j.required_experience_min, 0)')
    expect(sql).toContain('v_years_experience <= j.required_experience_max')
  })

  it('hard-excludes internship postings once past 1 year of experience', () => {
    expect(sql).toContain("j.job_type <> 'internship' or v_years_experience <= 1")
  })
})
