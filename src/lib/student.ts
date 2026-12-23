export interface Profile {
  id: string;
  full_name: string;
  enrollment_no: string;
  admission_year: number | null;
  department: string | null;
  mobile_number: string | null;
  year_of_study: number | null;
  enrollment_flag: 'none' | 'duplicate_enrollment';
  review_reasons: string[];
  is_active: boolean;
}

export const COLLEGE_EMAIL_SUFFIX = '@ldce.ac.in';

export const SAMPLE_ENROLLMENT = '240280116001';
export const SAMPLE_EMAIL = '24itabc001@ldce.ac.in';

export const DEPARTMENT_BY_CODE: Record<string, string> = {
  '02': 'Automobile Engineering',
  '03': 'Biomedical Engineering',
  '05': 'Chemical Engineering',
  '06': 'Civil Engineering',
  '07': 'Computer Engineering',
  '09': 'Electrical Engineering',
  '11': 'Electronics & Communication',
  '13': 'Environmental Engineering',
  '16': 'Information Technology',
  '17': 'Instrumentation & Control',
  '19': 'Mechanical Engineering',
  '26': 'Rubber Technology',
  '29': 'Textile Technology',
  '41': 'Robotics and Automation',
};

export function isCollegeEmail(email: string): boolean {
  return email.toLowerCase().endsWith(COLLEGE_EMAIL_SUFFIX);
}

export function isValidEnrollment(no: string): boolean {
  return /^[0-9]{2}028[0-9]{2}(02|03|05|06|07|09|11|13|16|17|19|26|29|41)[0-9]{3}$/.test(no);
}

export function isValidEmailFormat(email: string): boolean {
  const local = email.split('@')[0]?.toLowerCase() ?? '';
  return /^[0-9]{2}[a-z]{2}[a-z]{3}[0-9]{3}$/.test(local);
}

export interface EnrollmentInfo {
  admissionYear: number | null;
  department: string | null;
}

export function deriveFromEnrollment(no: string): EnrollmentInfo {
  if (!isValidEnrollment(no)) return { admissionYear: null, department: null };
  return {
    admissionYear: 2000 + parseInt(no.slice(0, 2), 10),
    department: DEPARTMENT_BY_CODE[no.slice(7, 9)] ?? null,
  };
}
