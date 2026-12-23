import { Navbar } from '@/components/customer/Navbar';
import { Footer } from '@/components/customer/Footer';
import { QrActiveBanner } from '@/components/customer/QrActiveBanner';

export default function CustomerLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="flex min-h-screen flex-col">
      <Navbar />
      <main className="flex-1 pt-20">
        <QrActiveBanner />
        {children}
      </main>
      <Footer />
    </div>
  );
}
