import { ForgotForm } from '@/components/auth/PasswordForms';

export const metadata = { title: 'Forgot password' };
export default function Page() { return <div className="auth"><div className="auth-card"><ForgotForm /></div></div>; }
