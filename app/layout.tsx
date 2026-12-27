import type { Metadata } from 'next';
import './styles.css';

export const metadata: Metadata = {
  title: 'Dellivery | NDR Desk',
  description: 'A workspace for managing failed deliveries.',
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body>{children}</body></html>;
}
