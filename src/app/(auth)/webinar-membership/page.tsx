import RegisterForm from '@/components/auth/RegisterForm';

export const metadata = { title: 'Sign Up' };
export default function SignUpPage() {
  return <div className="auth"><div className="auth-card wide"><RegisterForm /></div></div>;
}
