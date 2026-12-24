import type { Metadata } from 'next';
import {
  Space_Grotesk,
  Plus_Jakarta_Sans,
  JetBrains_Mono,
} from 'next/font/google';
import './globals.css';
import Navbar, { NavUser } from '@/components/Navbar';
import Footer from '@/components/Footer';
import IntroOverlay from '@/components/IntroOverlay';
import { isAdminAuthenticated } from '@/lib/admin-auth';
import { createClient, isSupabaseConfigured } from '@/lib/supabase/server';

const spaceGrotesk = Space_Grotesk({
  subsets: ['latin'],
  variable: '--font-heading',
  weight: ['500', '600', '700'],
  display: 'swap',
});

const plusJakartaSans = Plus_Jakarta_Sans({
  subsets: ['latin'],
  variable: '--font-sans',
  weight: ['400', '500', '600', '700'],
  display: 'swap',
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ['latin'],
  variable: '--font-mono',
  weight: ['400', '500', '600'],
  display: 'swap',
});

const SITE_URL =
  process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/+$/, '') ||
  'https://ignitex-iot.vercel.app';

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: 'IgniteX IoT Club — School of CSA, REVA University',
    template: '%s | IgniteX IoT Club',
  },
  description:
    'IgniteX IoT Club is the official student tech club of the School of CSA, REVA University — hosting hands-on workshops, hackathons, AI, coding & IoT projects.',
  keywords: [
    'IgniteX IoT',
    'IgniteX IoT Club',
    'REVA University',
    'School of CSA REVA University',
    'REVA University IoT Club',
    'Coding Workshops',
    'AI & IoT Club',
    'Student Hackathon',
  ],
  authors: [{ name: 'IgniteX IoT Club' }],
  alternates: {
    canonical: SITE_URL,
  },
  openGraph: {
    title: 'IgniteX IoT Club — School of CSA, REVA University',
    description:
      'Official student-driven technology club under the School of CSA, REVA University. Explore hands-on workshops, hackathons, projects, and student leadership.',
    url: SITE_URL,
    siteName: 'IgniteX IoT Club',
    locale: 'en_US',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'IgniteX IoT Club — School of CSA, REVA University',
    description:
      'Official student tech club of the School of CSA, REVA University — hands-on workshops, hackathons, AI, coding & IoT projects.',
  },
};

async function getNavUser(): Promise<NavUser | null> {
  try {
    if (await isAdminAuthenticated()) {
      return {
        href: '/admin',
        name: 'Admin',
        photoUrl: '/logo.png',
        isAdmin: true,
      };
    }

    if (isSupabaseConfigured()) {
      const supabase = await createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (user && user.email) {
        const { data: member } = await supabase
          .from('team_members')
          .select('name, photo_url')
          .or(
            `auth_user_id.eq.${user.id},member_email.eq.${user.email.toLowerCase()}`
          )
          .maybeSingle();

        return {
          href: '/account',
          name: member?.name || user.email.split('@')[0],
          photoUrl: member?.photo_url || null,
          isAdmin: false,
        };
      }
    }
  } catch {
    // fallback to signed-out state
  }
  return null;
}

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const navUser = await getNavUser();

  const organizationJsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'Organization',
        name: 'IgniteX IoT Club',
        alternateName: [
          'IgniteX IoT',
          'IgniteX IoT — School of CSA, REVA University',
        ],
        description:
          'IgniteX IoT Club is a student-driven technology club under the School of Computer Science and Applications (CSA), REVA University, dedicated to hands-on workshops, hackathons, coding, AI, IoT, and real-world student projects.',
        url: SITE_URL,
        logo: `${SITE_URL}/logo.png`,
        email: 'revaiotclub@gmail.com',
        foundingDate: '2025',
        sameAs: ['https://www.instagram.com/ignitex.iot'],
        department: {
          '@type': 'Organization',
          name: 'School of Computer Science and Applications (CSA)',
        },
        parentOrganization: {
          '@type': 'CollegeOrUniversity',
          name: 'REVA University',
          address: {
            '@type': 'PostalAddress',
            addressLocality: 'Bengaluru',
            addressRegion: 'Karnataka',
            addressCountry: 'IN',
          },
        },
        address: {
          '@type': 'PostalAddress',
          addressLocality: 'Bengaluru',
          addressRegion: 'Karnataka',
          addressCountry: 'IN',
        },
      },
      {
        '@type': 'WebSite',
        name: 'IgniteX IoT Club',
        url: SITE_URL,
        description:
          'Official website of IgniteX IoT Club, School of CSA, REVA University.',
      },
    ],
  };

  return (
    <html
      lang="en"
      className={`${spaceGrotesk.variable} ${plusJakartaSans.variable} ${jetbrainsMono.variable}`}
      data-scroll-behavior="smooth"
      suppressHydrationWarning
    >
      <body suppressHydrationWarning>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify(organizationJsonLd),
          }}
        />
        <IntroOverlay />
        <Navbar navUser={navUser} />
        <main className="main-wrapper">{children}</main>
        <Footer />
      </body>
    </html>
  );
}
