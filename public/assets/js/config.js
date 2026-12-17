// Site-wide settings. Edit these values before publishing.
window.SITE = {
  name: "GeoSAI",
  tagline: "Layanan dan data geospasial untuk Indonesia: uji tuntas, penginderaan jauh, analisis, dan data spasial siap pakai.",
  contacts: {
    // Email is the main channel: every "ask" and "order" button opens a
    // pre-filled email to this address.
    email: "geosai.geospatial@gmail.com",
    // Leave a value empty ("") to hide it. Fill these in once the channels exist.
    telegram: "",
    telegramLabel: "",
    discord: "",
    discordLabel: "",
    tiktok: "https://www.tiktok.com/@geosai.geospatial",
    tiktokLabel: "@geosai.geospatial",
    // Channels shown as "segera hadir" (coming soon). Remove a name once its link is set above.
    comingSoon: ["Telegram", "Discord"],
  },
  // GoatCounter site code (geosai.goatcounter.com), used by the admin's
  // Visitors panel. The counting script itself is in the <head> of each page.
  analytics: {
    goatcounter: "geosai",
  },
  responseTime: "Biasanya membalas dalam 1×24 jam (hari kerja, WIB).",
  // Crypto addresses for the "Dukung GeoSAI" banner above the footer. One
  // entry per address; list every network that address accepts. Leave the
  // list empty ([]) to hide the banner. test/support.test.js checks each
  // address's checksum, so a typo here fails `npm test`.
  support: {
    crypto: [
      { networks: ["Ethereum", "BNB Smart Chain", "Arbitrum One"], address: "0x5587413DCe89D217fb05F7F04afcE619E3b7b100" },
      { networks: ["Bitcoin (native SegWit)"], address: "bc1q9kkt27u2nhk9uh37d0gylvmcjzdcykj0yseaz5" },
      { networks: ["Solana"], address: "EU4NBmqUuiTtJoaSS7EqCraiRwLoz1F2XmNhk94kn6HT" },
    ],
  },
};
