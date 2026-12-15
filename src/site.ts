// Small things you may want to change without touching the pages.
export const site = {
  name: 'plausible strangers.',
  description:
    'Electronic music to dance to, drift off to, and play a little too loud. Hypnotic house, techno and electroclash, with strange voices, misplaced instruments and occasional noise. Human-directed, machine-made.',
  // Shown under "elsewhere / contact". Add more as they exist.
  links: [
    { label: 'spotify', href: 'https://open.spotify.com/artist/1NBYYiDWfjFVdCgWYQQ6Rj' },
    { label: 'apple music', href: 'https://music.apple.com/us/artist/plausible-strangers/6839443574' },
    { label: 'youtube music', href: 'https://music.youtube.com/channel/UCp5DODBgmcMb97UNoZrh_aA' },
    { label: 'amazon music', href: 'https://music.amazon.com/artists/B0HSWLH26P/plausible-strangers' },
    { label: 'shazam', href: 'https://www.shazam.com/artist/plausible-strangers/6839443574' },
    { label: 'aethrmusik', href: 'https://aethrmusik.com/artist/plausiblestrangers' },
    { label: 'suno', href: 'https://suno.com/@plausiblestrangers' },
    { label: 'instagram', href: 'https://www.instagram.com/plausiblestrangers' },
    { label: 'x / twitter', href: 'https://x.com/plstrangers' },
    { label: 'github', href: 'https://github.com/burningtree/plausiblestrangers' },
  ],
  // Our music is free: CC0, no rights reserved (except remixes of other people's songs).
  license: {
    name: 'CC0 1.0',
    title: 'Creative Commons CC0 1.0 Universal (public domain dedication)',
    url: 'https://creativecommons.org/publicdomain/zero/1.0/',
  },
  // shown as the site's account when links are shared on X
  twitter: '@plstrangers',
  // Leave empty to hide.
  email: '',
  // The people behind it, shown on /about. `role` (a few words next to the name) and `links` are optional.
  people: [
    {
      name: 'Tree',
      role: undefined as string | undefined,
      location: 'Czech Republic',
      // a photo in public/art/people/, e.g. '/art/people/tree.webp'
      photo: '/art/people/tree.webp' as string | undefined,
      bio: "I'm the one standing too close to the speakers. I never learned to play, so in the evenings I tell the machine what I hear in my head. Then I wait for the bass to come in.",
      links: [] as { label: string; href: string }[],
    },
  ],
};
