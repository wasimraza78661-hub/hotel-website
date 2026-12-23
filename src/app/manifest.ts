import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Pushpak Admin — Golden Bird Hotel Pushpak',
    short_name: 'Pushpak Admin',
    description:
      'Owner & Manager control panel for Golden Bird Hotel Pushpak: live orders, rooms, bookings, QR studio, and menu management.',
    start_url: '/admin',
    scope: '/',
    display: 'standalone',
    background_color: '#0E1714',
    theme_color: '#0E1714',
    orientation: 'any',
    icons: [
      {
        src: '/icons/admin-192.png',
        sizes: '192x192',
        type: 'image/png',
        purpose: 'any',
      },
      {
        src: '/icons/admin-512.png',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'any',
      },
    ],
  };
}
