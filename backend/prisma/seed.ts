import {
  DemoRole,
  ListingCategory,
  ListingCondition,
  ListingStatus,
  NotificationType,
  OrderStatus,
  PrismaClient,
} from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

const IDS = {
  users: {
    demoSeller: '11111111-1111-4111-8111-111111111101',
    demoBuyer: '11111111-1111-4111-8111-111111111102',
    sellerLiam: '11111111-1111-4111-8111-111111111103',
    sellerSofia: '11111111-1111-4111-8111-111111111104',
    sellerNoah: '11111111-1111-4111-8111-111111111105',
    sellerElena: '11111111-1111-4111-8111-111111111106',
  },
  listings: {
    iphone: '22222222-2222-4222-8222-222222222201',
    macbook: '22222222-2222-4222-8222-222222222202',
    sneakers: '22222222-2222-4222-8222-222222222203',
    earbuds: '22222222-2222-4222-8222-222222222204',
    cityBike: '22222222-2222-4222-8222-222222222205',
    vase: '22222222-2222-4222-8222-222222222206',
    headphones: '22222222-2222-4222-8222-222222222207',
    leatherJacket: '22222222-2222-4222-8222-222222222208',
    espressoMachine: '22222222-2222-4222-8222-222222222209',
    skincareSet: '22222222-2222-4222-8222-222222222210',
    tennisRacket: '22222222-2222-4222-8222-222222222211',
    electricScooter: '22222222-2222-4222-8222-222222222212',
    mechanicalKeyboard: '22222222-2222-4222-8222-222222222213',
    deskLamp: '22222222-2222-4222-8222-222222222214',
    mirrorlessCamera: '22222222-2222-4222-8222-222222222215',
    studioMonitor: '22222222-2222-4222-8222-222222222216',
    minimalistWatch: '22222222-2222-4222-8222-222222222217',
    leatherBag: '22222222-2222-4222-8222-222222222218',
    travelBackpack: '22222222-2222-4222-8222-222222222219',
    sunglasses: '22222222-2222-4222-8222-222222222220',
    accentChair: '22222222-2222-4222-8222-222222222221',
    modernSofa: '22222222-2222-4222-8222-222222222222',
    woodyPerfume: '22222222-2222-4222-8222-222222222223',
    dumbbellSet: '22222222-2222-4222-8222-222222222224',
    acousticGuitar: '22222222-2222-4222-8222-222222222225',
    instantCamera: '22222222-2222-4222-8222-222222222226',
    designBook: '22222222-2222-4222-8222-222222222227',
    roadCruiserBike: '22222222-2222-4222-8222-222222222228',
  },
  orders: {
    completedKeyboard: '33333333-3333-4333-8333-333333333301',
    completedLamp: '33333333-3333-4333-8333-333333333302',
    completedBook: '33333333-3333-4333-8333-333333333303',
  },
  reviews: {
    review1: '44444444-4444-4444-8444-444444444401',
    review2: '44444444-4444-4444-8444-444444444402',
    review3: '44444444-4444-4444-8444-444444444403',
  },
  conversations: {
    phoneChat: '55555555-5555-4555-8555-555555555501',
    bikeChat: '55555555-5555-4555-8555-555555555502',
    macbookChat: '55555555-5555-4555-8555-555555555503',
  },
  messages: {
    m1: '66666666-6666-4666-8666-666666666601',
    m2: '66666666-6666-4666-8666-666666666602',
    m3: '66666666-6666-4666-8666-666666666603',
    m4: '66666666-6666-4666-8666-666666666604',
    m5: '66666666-6666-4666-8666-666666666605',
    m6: '66666666-6666-4666-8666-666666666606',
    m7: '66666666-6666-4666-8666-666666666607',
    m8: '66666666-6666-4666-8666-666666666608',
    m9: '66666666-6666-4666-8666-666666666609',
    m10: '66666666-6666-4666-8666-666666666610',
  },
  notifications: {
    n1: '77777777-7777-4777-8777-777777777701',
    n2: '77777777-7777-4777-8777-777777777702',
    n3: '77777777-7777-4777-8777-777777777703',
    n4: '77777777-7777-4777-8777-777777777704',
    n5: '77777777-7777-4777-8777-777777777705',
    n6: '77777777-7777-4777-8777-777777777706',
  },
} as const;

async function main(): Promise<void> {
  console.log('Seeding Swaply database...');

  const demoPasswordHash = await bcrypt.hash('SwaplyDemo1!', 10);

  // 1. Seed Users (2 Demo accounts + 4 additional sellers)
  const usersData = [
    {
      id: IDS.users.demoSeller,
      email: 'alex.morgan@swaply.demo',
      username: 'alexmorgan',
      passwordHash: demoPasswordHash,
      firstName: 'Alex',
      lastName: 'Morgan',
      bio: 'Curated tech, minimalist home objects, and well-maintained everyday gear. Fast shipping within 24 hours.',
      avatarUrl:
        'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=256&h=256&fit=crop&crop=faces',
      isDemo: true,
      demoRole: DemoRole.SELLER,
    },
    {
      id: IDS.users.demoBuyer,
      email: 'maya.chen@swaply.demo',
      username: 'mayachen',
      passwordHash: demoPasswordHash,
      firstName: 'Maya',
      lastName: 'Chen',
      bio: 'Product designer collecting second-hand classics, lightweight bikes, and clean audio gear.',
      avatarUrl:
        'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=256&h=256&fit=crop&crop=faces',
      isDemo: true,
      demoRole: DemoRole.BUYER,
    },
    {
      id: IDS.users.sellerLiam,
      email: 'liam.brooks@swaply.demo',
      username: 'liambrooks',
      passwordHash: demoPasswordHash,
      firstName: 'Liam',
      lastName: 'Brooks',
      bio: 'Outdoor cyclist & coffee enthusiast selling gently used equipment.',
      avatarUrl:
        'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=256&h=256&fit=crop&crop=faces',
      isDemo: false,
      demoRole: null,
    },
    {
      id: IDS.users.sellerSofia,
      email: 'sofia.navarro@swaply.demo',
      username: 'sofianavarro',
      passwordHash: demoPasswordHash,
      firstName: 'Sofia',
      lastName: 'Navarro',
      bio: 'Interior stylist clearing studio pieces, vintage outerwear, and beauty essentials.',
      avatarUrl:
        'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=256&h=256&fit=crop&crop=faces',
      isDemo: false,
      demoRole: null,
    },
    {
      id: IDS.users.sellerNoah,
      email: 'noah.patel@swaply.demo',
      username: 'noahpatel',
      passwordHash: demoPasswordHash,
      firstName: 'Noah',
      lastName: 'Patel',
      bio: 'Photographer and musician rotating lenses, studio monitors, and acoustic gear.',
      avatarUrl:
        'https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?w=256&h=256&fit=crop&crop=faces',
      isDemo: false,
      demoRole: null,
    },
    {
      id: IDS.users.sellerElena,
      email: 'elena.rossi@swaply.demo',
      username: 'elenarossi',
      passwordHash: demoPasswordHash,
      firstName: 'Elena',
      lastName: 'Rossi',
      bio: 'Curator of Scandinavian furniture, leather accessories, and niche fragrances.',
      avatarUrl:
        'https://images.unsplash.com/photo-1544005313-94ddf0286df2?w=256&h=256&fit=crop&crop=faces',
      isDemo: false,
      demoRole: null,
    },
  ];

  for (const user of usersData) {
    await prisma.user.upsert({
      where: { email: user.email },
      update: {
        firstName: user.firstName,
        lastName: user.lastName,
        bio: user.bio,
        avatarUrl: user.avatarUrl,
        isDemo: user.isDemo,
        demoRole: user.demoRole,
      },
      create: user,
    });
  }

  // 2. Seed 28 Realistic Marketplace Listings across all 7 categories
  const listingsData = [
    // --- ELECTRONICS ---
    {
      id: IDS.listings.iphone,
      sellerId: IDS.users.demoSeller,
      title: 'Graphite Pro Smartphone 256GB',
      description:
        'Unlocked 256GB model in graphite titanium. Battery health at 94%, always kept in a MagSafe case with a screen protector. Includes original box and braided USB-C cable.',
      priceCents: 49900,
      category: ListingCategory.ELECTRONICS,
      condition: ListingCondition.LIKE_NEW,
      status: ListingStatus.AVAILABLE,
      images: [
        'https://images.unsplash.com/photo-1511707171634-5f897ff02aa9?w=900&q=80',
      ],
    },
    {
      id: IDS.listings.macbook,
      sellerId: IDS.users.demoSeller,
      title: 'Ultrabook 14" M-Series Everyday Laptop',
      description:
        '16GB unified memory, 512GB SSD. Zero dead pixels, clean aluminum chassis with minor bottom wear. Ideal for remote engineering or design work.',
      priceCents: 79900,
      category: ListingCategory.ELECTRONICS,
      condition: ListingCondition.GREAT,
      status: ListingStatus.AVAILABLE,
      images: [
        'https://images.unsplash.com/photo-1517336714731-489689fd1ca8?w=900&q=80',
      ],
    },
    {
      id: IDS.listings.earbuds,
      sellerId: IDS.users.demoSeller,
      title: 'Active Noise-Canceling Wireless Earbuds',
      description:
        'USB-C charging case, sanitized and fitted with brand-new unused silicone ear tips (S/M/L). Crystal-clear transparency mode and 24h case battery.',
      priceCents: 12000,
      category: ListingCategory.ELECTRONICS,
      condition: ListingCondition.GREAT,
      status: ListingStatus.AVAILABLE,
      images: [
        'https://images.unsplash.com/photo-1572569511254-d8f925fe2cbb?w=900&q=80',
      ],
    },
    {
      id: IDS.listings.headphones,
      sellerId: IDS.users.demoSeller,
      title: 'Studio Over-Ear Wireless Headphones',
      description:
        'Matte black finish with memory-foam ear cushions. 40-hour battery life, multipoint Bluetooth, and hard travel shell included.',
      priceCents: 18900,
      category: ListingCategory.ELECTRONICS,
      condition: ListingCondition.LIKE_NEW,
      status: ListingStatus.AVAILABLE,
      images: [
        'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=900&q=80',
      ],
    },
    {
      id: IDS.listings.mirrorlessCamera,
      sellerId: IDS.users.sellerNoah,
      title: 'Mirrorless Digital Camera + 35mm Prime Lens',
      description:
        '24MP APS-C sensor, under 4,200 shutter actuations. Includes crisp 35mm f/1.8 prime lens, two original batteries, leather strap, and dual charger.',
      priceCents: 64000,
      category: ListingCategory.ELECTRONICS,
      condition: ListingCondition.LIKE_NEW,
      status: ListingStatus.AVAILABLE,
      images: [
        'https://images.unsplash.com/photo-1516035069371-29a1b244cc32?w=900&q=80',
      ],
    },
    {
      id: IDS.listings.studioMonitor,
      sellerId: IDS.users.sellerNoah,
      title: '27" 4K IPS USB-C Creator Monitor',
      description:
        'Factory calibrated 99% sRGB panel with 65W single-cable USB-C power delivery, height-adjustable aluminum stand, and zero backlight bleed.',
      priceCents: 28500,
      category: ListingCategory.ELECTRONICS,
      condition: ListingCondition.GREAT,
      status: ListingStatus.AVAILABLE,
      images: [
        'https://images.unsplash.com/photo-1527443224154-c4a3942d3acf?w=900&q=80',
      ],
    },
    {
      id: IDS.listings.minimalistWatch,
      sellerId: IDS.users.demoSeller,
      title: 'Minimalist Steel Smart Chrono Watch',
      description:
        'Sapphire glass display, 5-day battery life, GPS tracking, and quick-release matte silicone strap. Includes magnetic USB-C charging puck.',
      priceCents: 16500,
      category: ListingCategory.ELECTRONICS,
      condition: ListingCondition.LIKE_NEW,
      status: ListingStatus.AVAILABLE,
      images: [
        'https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=900&q=80',
      ],
    },

    // --- FASHION ---
    {
      id: IDS.listings.sneakers,
      sellerId: IDS.users.sellerSofia,
      title: 'Retro Running Sneakers (EU 42)',
      description:
        'Worn three times indoors. Breathable mesh upper with supportive cushioned midsole and grippy rubber outsole. Comes with spare laces.',
      priceCents: 8500,
      category: ListingCategory.FASHION,
      condition: ListingCondition.LIKE_NEW,
      status: ListingStatus.AVAILABLE,
      images: [
        'https://images.unsplash.com/photo-1542291026-7eec264c27ff?w=900&q=80',
      ],
    },
    {
      id: IDS.listings.leatherJacket,
      sellerId: IDS.users.sellerSofia,
      title: 'Minimalist Lambskin Moto Jacket (Size M)',
      description:
        'Supple full-grain dark espresso leather with brushed silver zippers and breathable cupro lining. Broken in nicely with zero scuffs.',
      priceCents: 21000,
      category: ListingCategory.FASHION,
      condition: ListingCondition.GREAT,
      status: ListingStatus.AVAILABLE,
      images: [
        'https://images.unsplash.com/photo-1551028719-00167b16eac5?w=900&q=80',
      ],
    },
    {
      id: IDS.listings.leatherBag,
      sellerId: IDS.users.sellerElena,
      title: 'Structured Full-Grain Leather Tote Bag',
      description:
        'Vegetable-tanned Italian calfskin tote that easily fits a 14" laptop and daily essentials. Comes with dust bag and detachable crossbody strap.',
      priceCents: 15500,
      category: ListingCategory.FASHION,
      condition: ListingCondition.LIKE_NEW,
      status: ListingStatus.AVAILABLE,
      images: [
        'https://images.unsplash.com/photo-1548036328-c9fa89d128fa?w=900&q=80',
      ],
    },
    {
      id: IDS.listings.travelBackpack,
      sellerId: IDS.users.sellerLiam,
      title: 'Water-Resistant 24L Everyday Commuter Backpack',
      description:
        'Weatherproof ballistic nylon, suspended padded laptop sleeve, hidden passport pocket, and breathable back panel. Used for two weekend trips.',
      priceCents: 9200,
      category: ListingCategory.FASHION,
      condition: ListingCondition.GREAT,
      status: ListingStatus.AVAILABLE,
      images: [
        'https://images.unsplash.com/photo-1553062407-98eeb64c6a62?w=900&q=80',
      ],
    },
    {
      id: IDS.listings.sunglasses,
      sellerId: IDS.users.sellerElena,
      title: 'Polarized Acetate Frame Sunglasses',
      description:
        'Hand-finished tortoise acetate frame with UV400 polarized dark green lenses. Zero scratches on lenses; includes hard case and cleaning cloth.',
      priceCents: 6800,
      category: ListingCategory.FASHION,
      condition: ListingCondition.NEW,
      status: ListingStatus.AVAILABLE,
      images: [
        'https://images.unsplash.com/photo-1511499767150-a48a237f0083?w=900&q=80',
      ],
    },

    // --- HOME & LIVING ---
    {
      id: IDS.listings.vase,
      sellerId: IDS.users.sellerSofia,
      title: 'Hand-Thrown Sculptural Ceramic Vase',
      description:
        'Matte raw stoneware with organic silhouette, 28cm tall. Waterproof glazed interior suitable for dried botanicals or fresh stems.',
      priceCents: 3500,
      category: ListingCategory.HOME_LIVING,
      condition: ListingCondition.LIKE_NEW,
      status: ListingStatus.AVAILABLE,
      images: [
        'https://images.unsplash.com/photo-1578500494198-246f612d3b3d?w=900&q=80',
      ],
    },
    {
      id: IDS.listings.espressoMachine,
      sellerId: IDS.users.sellerLiam,
      title: 'Compact Stainless Steel Espresso Machine',
      description:
        '15-bar Italian pump, commercial steam wand for microfoam, and 58mm bottomless portafilter upgrade included. Descaled regularly.',
      priceCents: 32000,
      category: ListingCategory.HOME_LIVING,
      condition: ListingCondition.GREAT,
      status: ListingStatus.AVAILABLE,
      images: [
        'https://images.unsplash.com/photo-1514432324607-a09d9b4aefdd?w=900&q=80',
      ],
    },
    {
      id: IDS.listings.accentChair,
      sellerId: IDS.users.sellerElena,
      title: 'Mid-Century Solid Oak Lounge Armchair',
      description:
        'Sculpted solid oak frame with textured warm bouclé cushion. Smoke-free studio piece with sturdy joinery and protective felt floor glides.',
      priceCents: 24500,
      category: ListingCategory.HOME_LIVING,
      condition: ListingCondition.GREAT,
      status: ListingStatus.AVAILABLE,
      images: [
        'https://images.unsplash.com/photo-1586023492125-27b2c045efd7?w=900&q=80',
      ],
    },
    {
      id: IDS.listings.modernSofa,
      sellerId: IDS.users.sellerElena,
      title: 'Velvet 2-Seater Studio Reading Sofa',
      description:
        'Deep emerald velvet upholstery on tapered walnut legs, 165cm wide — ideal for apartments or home offices. Professionally steam-cleaned.',
      priceCents: 48000,
      category: ListingCategory.HOME_LIVING,
      condition: ListingCondition.GOOD,
      status: ListingStatus.AVAILABLE,
      images: [
        'https://images.unsplash.com/photo-1555041469-a586c61ea9bc?w=900&q=80',
      ],
    },

    // --- BEAUTY ---
    {
      id: IDS.listings.skincareSet,
      sellerId: IDS.users.sellerSofia,
      title: 'Botanical Hydration Serum & Cream Duo (Sealed)',
      description:
        'Unopened luxury gift box containing hyaluronic acid serum (30ml) and barrier repair moisturizer (50ml). Expires late 2028.',
      priceCents: 5800,
      category: ListingCategory.BEAUTY,
      condition: ListingCondition.NEW,
      status: ListingStatus.AVAILABLE,
      images: [
        'https://images.unsplash.com/photo-1620916566398-39f1143ab7be?w=900&q=80',
      ],
    },
    {
      id: IDS.listings.woodyPerfume,
      sellerId: IDS.users.sellerElena,
      title: 'Cedar & Bergamot Eau de Parfum (50ml)',
      description:
        'Sprayed twice to test, 98% full in original minimalist glass flacon and rigid presentation box. Warm cedarwood, fig leaf, and crisp bergamot notes.',
      priceCents: 7400,
      category: ListingCategory.BEAUTY,
      condition: ListingCondition.LIKE_NEW,
      status: ListingStatus.AVAILABLE,
      images: [
        'https://images.unsplash.com/photo-1541643600914-78b084683601?w=900&q=80',
      ],
    },

    // --- SPORTS ---
    {
      id: IDS.listings.cityBike,
      sellerId: IDS.users.sellerLiam,
      title: 'Lightweight Aluminum City Commuter Bike',
      description:
        '10.8kg matte black alloy frame, 8-speed Shimano internal drivetrain, hydraulic disc brakes. Freshly tuned last month — ready for daily city rides.',
      priceCents: 25000,
      category: ListingCategory.SPORTS,
      condition: ListingCondition.GREAT,
      status: ListingStatus.AVAILABLE,
      images: [
        'https://images.unsplash.com/photo-1485965120184-e220f721d03e?w=900&q=80',
      ],
    },
    {
      id: IDS.listings.tennisRacket,
      sellerId: IDS.users.sellerLiam,
      title: 'Carbon Graphite Pro Tennis Racket (Grip 3)',
      description:
        '300g unstrung weight, 16x19 open string pattern. Freshly strung with multifilament strings at 52 lbs. Includes padded sleeve.',
      priceCents: 11500,
      category: ListingCategory.SPORTS,
      condition: ListingCondition.GOOD,
      status: ListingStatus.AVAILABLE,
      images: [
        'https://images.unsplash.com/photo-1554068865-24cecd4e34b8?w=900&q=80',
      ],
    },
    {
      id: IDS.listings.dumbbellSet,
      sellerId: IDS.users.sellerLiam,
      title: 'Cast-Iron Adjustable Home Dumbbell Pair (20kg)',
      description:
        'Compact hex-grip steel handles with spin-lock collars and rubber-coated plates from 2kg to 10kg per hand. Great for apartment strength training.',
      priceCents: 8800,
      category: ListingCategory.SPORTS,
      condition: ListingCondition.GREAT,
      status: ListingStatus.AVAILABLE,
      images: [
        'https://images.unsplash.com/photo-1517836357463-d25dfeac3438?w=900&q=80',
      ],
    },

    // --- VEHICLES ---
    {
      id: IDS.listings.electricScooter,
      sellerId: IDS.users.sellerLiam,
      title: 'Urban Electric Commuter Moped & Charger',
      description:
        '45km real-world range, removable lithium battery pack, bright LED headlight, and disc brakes. Garaged indoors with only 210km on the odometer.',
      priceCents: 59500,
      category: ListingCategory.VEHICLES,
      condition: ListingCondition.GREAT,
      status: ListingStatus.AVAILABLE,
      images: [
        'https://images.unsplash.com/photo-1558981806-ec527fa84c39?w=900&q=80',
      ],
    },
    {
      id: IDS.listings.roadCruiserBike,
      sellerId: IDS.users.sellerNoah,
      title: 'Step-Through Electric Assist City E-Bike',
      description:
        '250W quiet rear hub motor with 3 pedal-assist modes, integrated rear rack, and puncture-resistant commuter tires. Includes UL-certified fast charger.',
      priceCents: 69000,
      category: ListingCategory.VEHICLES,
      condition: ListingCondition.LIKE_NEW,
      status: ListingStatus.AVAILABLE,
      images: [
        'https://images.unsplash.com/photo-1532298229144-0ec0c57515c7?w=900&q=80',
      ],
    },

    // --- OTHER ---
    {
      id: IDS.listings.acousticGuitar,
      sellerId: IDS.users.sellerNoah,
      title: 'Solid Spruce Top Dreadnought Acoustic Guitar',
      description:
        'Warm balanced tone with mahogany back and sides, fresh phosphor bronze strings, low comfortable action, and padded gig bag included.',
      priceCents: 23000,
      category: ListingCategory.OTHER,
      condition: ListingCondition.GREAT,
      status: ListingStatus.AVAILABLE,
      images: [
        'https://images.unsplash.com/photo-1510915361894-db8b60106cb1?w=900&q=80',
      ],
    },
    {
      id: IDS.listings.instantCamera,
      sellerId: IDS.users.sellerNoah,
      title: 'Retro Analog Instant Film Camera',
      description:
        'Classic instant film camera tested with fresh battery pack — sharp autofocus lens, working flash, and clean rollers. Ready for weekend shoots.',
      priceCents: 9500,
      category: ListingCategory.OTHER,
      condition: ListingCondition.LIKE_NEW,
      status: ListingStatus.AVAILABLE,
      images: [
        'https://images.unsplash.com/photo-1526170375885-4d8ecf77b99f?w=900&q=80',
      ],
    },

    // --- SOLD ITEMS (for realistic purchase history & seller reviews) ---
    {
      id: IDS.listings.mechanicalKeyboard,
      sellerId: IDS.users.demoSeller,
      title: 'CNC Aluminum 75% Mechanical Keyboard',
      description:
        'Hot-swappable gasket-mount board with pre-lubed tactile switches, PBT keycaps, and wireless tri-mode connectivity.',
      priceCents: 14500,
      category: ListingCategory.ELECTRONICS,
      condition: ListingCondition.LIKE_NEW,
      status: ListingStatus.SOLD,
      images: [
        'https://images.unsplash.com/photo-1595225476474-87563907a212?w=900&q=80',
      ],
    },
    {
      id: IDS.listings.deskLamp,
      sellerId: IDS.users.sellerSofia,
      title: 'Brushed Brass Architect Desk Lamp',
      description:
        'Warm dimmable LED table lamp with weighted marble base and articulating arm. Creates soft ambient studio light.',
      priceCents: 6800,
      category: ListingCategory.HOME_LIVING,
      condition: ListingCondition.LIKE_NEW,
      status: ListingStatus.SOLD,
      images: [
        'https://images.unsplash.com/photo-1507473885765-e6ed057f782c?w=900&q=80',
      ],
    },
    {
      id: IDS.listings.designBook,
      sellerId: IDS.users.sellerElena,
      title: 'Nordic Architecture & Industrial Design Monograph',
      description:
        'Hardcover first-edition collector coffee table book (360 pages, crisp dust jacket).',
      priceCents: 4200,
      category: ListingCategory.OTHER,
      condition: ListingCondition.LIKE_NEW,
      status: ListingStatus.SOLD,
      images: [
        'https://images.unsplash.com/photo-1544947950-fa07a98d237f?w=900&q=80',
      ],
    },
  ];

  for (const listing of listingsData) {
    await prisma.listing.upsert({
      where: { id: listing.id },
      update: {
        title: listing.title,
        description: listing.description,
        priceCents: listing.priceCents,
        category: listing.category,
        condition: listing.condition,
        status: listing.status,
        images: listing.images,
      },
      create: listing,
    });
  }

  // 3. Seed Favorites for Demo Buyer & Demo Seller
  const favoritesData = [
    { userId: IDS.users.demoBuyer, listingId: IDS.listings.iphone },
    { userId: IDS.users.demoBuyer, listingId: IDS.listings.cityBike },
    { userId: IDS.users.demoBuyer, listingId: IDS.listings.vase },
    { userId: IDS.users.demoBuyer, listingId: IDS.listings.headphones },
    { userId: IDS.users.demoBuyer, listingId: IDS.listings.mirrorlessCamera },
    { userId: IDS.users.demoBuyer, listingId: IDS.listings.accentChair },
    { userId: IDS.users.demoSeller, listingId: IDS.listings.espressoMachine },
    { userId: IDS.users.demoSeller, listingId: IDS.listings.acousticGuitar },
  ];

  for (const fav of favoritesData) {
    await prisma.favorite.upsert({
      where: {
        userId_listingId: {
          userId: fav.userId,
          listingId: fav.listingId,
        },
      },
      update: {},
      create: fav,
    });
  }

  // 4. Seed 3 Completed Orders + 3 Reviews
  await prisma.order.upsert({
    where: { idempotencyKey: 'seed-order-keyboard-001' },
    update: {},
    create: {
      id: IDS.orders.completedKeyboard,
      listingId: IDS.listings.mechanicalKeyboard,
      buyerId: IDS.users.demoBuyer,
      sellerId: IDS.users.demoSeller,
      amountCents: 14500,
      status: OrderStatus.PAID,
      stripeSessionId: 'cs_test_seed_keyboard_001',
      idempotencyKey: 'seed-order-keyboard-001',
    },
  });

  await prisma.order.upsert({
    where: { idempotencyKey: 'seed-order-lamp-002' },
    update: {},
    create: {
      id: IDS.orders.completedLamp,
      listingId: IDS.listings.deskLamp,
      buyerId: IDS.users.demoBuyer,
      sellerId: IDS.users.sellerSofia,
      amountCents: 6800,
      status: OrderStatus.PAID,
      stripeSessionId: 'cs_test_seed_lamp_002',
      idempotencyKey: 'seed-order-lamp-002',
    },
  });

  await prisma.order.upsert({
    where: { idempotencyKey: 'seed-order-book-003' },
    update: {},
    create: {
      id: IDS.orders.completedBook,
      listingId: IDS.listings.designBook,
      buyerId: IDS.users.demoSeller,
      sellerId: IDS.users.sellerElena,
      amountCents: 4200,
      status: OrderStatus.PAID,
      stripeSessionId: 'cs_test_seed_book_003',
      idempotencyKey: 'seed-order-book-003',
    },
  });

  await prisma.review.upsert({
    where: { orderId: IDS.orders.completedKeyboard },
    update: {},
    create: {
      id: IDS.reviews.review1,
      orderId: IDS.orders.completedKeyboard,
      reviewerId: IDS.users.demoBuyer,
      targetUserId: IDS.users.demoSeller,
      rating: 5,
      comment:
        'Packaged with extreme care and arrived looking brand new. Smooth transaction!',
    },
  });

  await prisma.review.upsert({
    where: { orderId: IDS.orders.completedLamp },
    update: {},
    create: {
      id: IDS.reviews.review2,
      orderId: IDS.orders.completedLamp,
      reviewerId: IDS.users.demoBuyer,
      targetUserId: IDS.users.sellerSofia,
      rating: 5,
      comment:
        'Beautiful brass finish, looks even better on my desk than in the photos.',
    },
  });

  await prisma.review.upsert({
    where: { orderId: IDS.orders.completedBook },
    update: {},
    create: {
      id: IDS.reviews.review3,
      orderId: IDS.orders.completedBook,
      reviewerId: IDS.users.demoSeller,
      targetUserId: IDS.users.sellerElena,
      rating: 5,
      comment:
        'Pristine collector copy and super quick shipping. Would happily buy from Elena again.',
    },
  });

  // 5. Seed 3 Active Conversations with Messages
  await prisma.conversation.upsert({
    where: {
      listingId_buyerId_sellerId: {
        listingId: IDS.listings.iphone,
        buyerId: IDS.users.demoBuyer,
        sellerId: IDS.users.demoSeller,
      },
    },
    update: {},
    create: {
      id: IDS.conversations.phoneChat,
      listingId: IDS.listings.iphone,
      buyerId: IDS.users.demoBuyer,
      sellerId: IDS.users.demoSeller,
    },
  });

  await prisma.conversation.upsert({
    where: {
      listingId_buyerId_sellerId: {
        listingId: IDS.listings.cityBike,
        buyerId: IDS.users.demoBuyer,
        sellerId: IDS.users.sellerLiam,
      },
    },
    update: {},
    create: {
      id: IDS.conversations.bikeChat,
      listingId: IDS.listings.cityBike,
      buyerId: IDS.users.demoBuyer,
      sellerId: IDS.users.sellerLiam,
    },
  });

  await prisma.conversation.upsert({
    where: {
      listingId_buyerId_sellerId: {
        listingId: IDS.listings.macbook,
        buyerId: IDS.users.sellerNoah,
        sellerId: IDS.users.demoSeller,
      },
    },
    update: {},
    create: {
      id: IDS.conversations.macbookChat,
      listingId: IDS.listings.macbook,
      buyerId: IDS.users.sellerNoah,
      sellerId: IDS.users.demoSeller,
    },
  });

  const baseTime = new Date('2026-12-06T14:00:00.000Z').getTime();
  const messagesData = [
    {
      id: IDS.messages.m1,
      conversationId: IDS.conversations.phoneChat,
      senderId: IDS.users.demoBuyer,
      content: 'Hi Alex! Is the Graphite Pro Smartphone still available?',
      readAt: new Date(baseTime + 2 * 60_000),
      createdAt: new Date(baseTime),
    },
    {
      id: IDS.messages.m2,
      conversationId: IDS.conversations.phoneChat,
      senderId: IDS.users.demoSeller,
      content:
        'Hey Maya! Yes, it is still available and factory reset ready to ship.',
      readAt: new Date(baseTime + 6 * 60_000),
      createdAt: new Date(baseTime + 4 * 60_000),
    },
    {
      id: IDS.messages.m3,
      conversationId: IDS.conversations.phoneChat,
      senderId: IDS.users.demoBuyer,
      content:
        'Awesome — are there any micro-scratches around the camera bezel?',
      readAt: new Date(baseTime + 12 * 60_000),
      createdAt: new Date(baseTime + 9 * 60_000),
    },
    {
      id: IDS.messages.m4,
      conversationId: IDS.conversations.phoneChat,
      senderId: IDS.users.demoSeller,
      content: 'Completely clean! Lenses and titanium rails look spotless.',
      readAt: null,
      createdAt: new Date(baseTime + 15 * 60_000),
    },
    {
      id: IDS.messages.m5,
      conversationId: IDS.conversations.bikeChat,
      senderId: IDS.users.demoBuyer,
      content:
        'Hi Liam! What frame size is the commuter bike? I am 170cm tall.',
      readAt: new Date(baseTime + 95 * 60_000),
      createdAt: new Date(baseTime + 90 * 60_000),
    },
    {
      id: IDS.messages.m6,
      conversationId: IDS.conversations.bikeChat,
      senderId: IDS.users.sellerLiam,
      content:
        'It is a Medium (54cm) frame — ideal for 165–178cm riders. Brakes and gears are freshly adjusted.',
      readAt: new Date(baseTime + 105 * 60_000),
      createdAt: new Date(baseTime + 100 * 60_000),
    },
    {
      id: IDS.messages.m7,
      conversationId: IDS.conversations.bikeChat,
      senderId: IDS.users.demoBuyer,
      content: 'Perfect! Does it include the kickstand and front LED light?',
      readAt: null,
      createdAt: new Date(baseTime + 112 * 60_000),
    },
    {
      id: IDS.messages.m8,
      conversationId: IDS.conversations.macbookChat,
      senderId: IDS.users.sellerNoah,
      content:
        'Hey Alex, how many battery cycles are on the 14" Ultrabook right now?',
      readAt: new Date(baseTime + 150 * 60_000),
      createdAt: new Date(baseTime + 145 * 60_000),
    },
    {
      id: IDS.messages.m9,
      conversationId: IDS.conversations.macbookChat,
      senderId: IDS.users.demoSeller,
      content: 'Only 86 cycles and 95% maximum capacity. Original charger included!',
      readAt: new Date(baseTime + 158 * 60_000),
      createdAt: new Date(baseTime + 155 * 60_000),
    },
    {
      id: IDS.messages.m10,
      conversationId: IDS.conversations.macbookChat,
      senderId: IDS.users.sellerNoah,
      content: 'Sounds great — can you ship it with signature confirmation tomorrow?',
      readAt: null,
      createdAt: new Date(baseTime + 165 * 60_000),
    },
  ];

  for (const msg of messagesData) {
    await prisma.message.upsert({
      where: { id: msg.id },
      update: {},
      create: msg,
    });
  }

  // 6. Seed Notifications for Demo Seller & Demo Buyer
  const notificationsData = [
    {
      id: IDS.notifications.n1,
      userId: IDS.users.demoSeller,
      type: NotificationType.NEW_REVIEW,
      title: 'New 5-star review',
      body: 'Maya Chen left you a 5-star review for CNC Aluminum 75% Mechanical Keyboard.',
      metadata: { orderId: IDS.orders.completedKeyboard, rating: 5 },
      isRead: false,
    },
    {
      id: IDS.notifications.n2,
      userId: IDS.users.demoSeller,
      type: NotificationType.ORDER_PAID,
      title: 'Item sold!',
      body: 'Your CNC Aluminum 75% Mechanical Keyboard sold for $145.00.',
      metadata: {
        orderId: IDS.orders.completedKeyboard,
        listingId: IDS.listings.mechanicalKeyboard,
      },
      isRead: true,
    },
    {
      id: IDS.notifications.n3,
      userId: IDS.users.demoBuyer,
      type: NotificationType.NEW_MESSAGE,
      title: 'New message from Alex Morgan',
      body: 'Completely clean! Lenses and titanium rails look spotless.',
      metadata: {
        conversationId: IDS.conversations.phoneChat,
        listingId: IDS.listings.iphone,
      },
      isRead: false,
    },
    {
      id: IDS.notifications.n4,
      userId: IDS.users.demoSeller,
      type: NotificationType.NEW_MESSAGE,
      title: 'New message from Noah Patel',
      body: 'Sounds great — can you ship it with signature confirmation tomorrow?',
      metadata: {
        conversationId: IDS.conversations.macbookChat,
        listingId: IDS.listings.macbook,
      },
      isRead: false,
    },
    {
      id: IDS.notifications.n5,
      userId: IDS.users.demoBuyer,
      type: NotificationType.NEW_MESSAGE,
      title: 'New message from Liam Brooks',
      body: 'It is a Medium (54cm) frame — ideal for 165–178cm riders.',
      metadata: {
        conversationId: IDS.conversations.bikeChat,
        listingId: IDS.listings.cityBike,
      },
      isRead: true,
    },
    {
      id: IDS.notifications.n6,
      userId: IDS.users.demoBuyer,
      type: NotificationType.ORDER_PAID,
      title: 'Order confirmed',
      body: 'Your payment of $68.00 for Brushed Brass Architect Desk Lamp is confirmed.',
      metadata: {
        orderId: IDS.orders.completedLamp,
        listingId: IDS.listings.deskLamp,
      },
      isRead: true,
    },
  ];

  for (const notification of notificationsData) {
    await prisma.notification.upsert({
      where: { id: notification.id },
      update: {},
      create: notification,
    });
  }

  console.log(
    'Seed completed successfully (6 users, 28 listings, 8 favorites, 3 orders, 3 reviews, 3 conversations, 10 messages, 6 notifications).'
  );
}

main()
  .catch((error: unknown) => {
    console.error('Seed failed:', error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
