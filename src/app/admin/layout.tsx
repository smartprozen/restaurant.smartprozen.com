import type { Metadata } from 'next';
import './admin.css';

export const metadata: Metadata = {
  title: {
    default: 'Admin',
    template: '%s · Admin',
  },
};

export default function AdminRootLayout({ children }: { children: React.ReactNode }) {
  return children;
}
