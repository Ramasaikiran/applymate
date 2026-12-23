import { describe, it, expect } from 'vitest'
import fs from 'node:fs'
import path from 'node:path'

// White-box regression guard: the admin "Match jobs" panel in
// AdminUserDetail.tsx builds its own candidate list client-side
// (skills-only filter against all active jobs) instead of calling
// get_eligible_jobs(). The SQL fix alone does not cover this screen.
//
// Bug scenario this guards: a 14-year professional with skills like
// Java, Python, AWS, Generative AI, SpringBoot would still be matched
// to an internship if that internship listed any of those skills,
// because skill overlap alone said nothing about experience.
describe('AdminUserDetail matched-jobs panel (white-box regression guard)', () => {
  const source = fs.readFileSync(
    path.resolve(__dirname, '../pages/admin/AdminUserDetail.tsx'),
    'utf-8'
  )

  it('imports the shared experience-matching predicate', () => {
    expect(source).toContain("import { isJobEligibleByExperience } from '../../lib/jobMatching'")
  })

  it('filters the skills-matched candidate list by experience too', () => {
    expect(source).toContain('j.required_skills.some(s => userSkills.map(u => u.toLowerCase()).includes(s.toLowerCase()))')
    expect(source).toContain('&& isJobEligibleByExperience(j, yearsExperience)')
  })

  it('reads years_experience from professional_details, not the profile row', () => {
    expect(source).toContain("select('technical_skills, years_experience')")
  })
})
