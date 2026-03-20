-- ================================================================
-- НомТан — Supabase Schema
-- Supabase Dashboard › SQL Editor дээр ажиллуулна уу
-- ================================================================

-- 1. BOOKS
create table if not exists public.books (
  id          bigserial    primary key,
  emoji       text         not null default '📚',
  title       text         not null,
  author      text         not null,
  genre       text         not null,
  price       integer      not null check (price > 0),
  rating      numeric(2,1) not null check (rating between 0 and 5),
  reviews     integer      not null default 0,
  is_new      boolean      not null default false,
  description text         not null default '',
  created_at  timestamptz  not null default now()
);

-- 2. ORDERS
create table if not exists public.orders (
  id         bigserial   primary key,
  name       text        not null,
  email      text        not null,
  phone      text,
  payment    text        not null,
  items      jsonb       not null,
  total      integer     not null check (total > 0),
  status     text        not null default 'pending',
  created_at timestamptz not null default now()
);

-- 3. ROW LEVEL SECURITY
alter table public.books  enable row level security;
alter table public.orders enable row level security;

-- anon users can read books (public catalogue)
create policy "public_read_books" on public.books
  for select using (true);

-- service_role (backend) manages everything — no extra policies needed

-- 4. INDEXES
create index if not exists books_genre_idx  on public.books (genre);
create index if not exists books_price_idx  on public.books (price);
create index if not exists books_rating_idx on public.books (rating desc);
create index if not exists orders_email_idx on public.orders (email);

-- 5. SEED DATA
insert into public.books (emoji, title, author, genre, price, rating, reviews, is_new, description) values
  ('📈','Rich Dad Poor Dad',                   'Robert Kiyosaki',   'Санхүү',         9900, 4.8, 1204, false, 'Санхүүгийн боловсролын тухай дэлхийд хамгийн алдартай ном. Баялаг, ядуурлын талаарх ойлголтыг бүрмөсөн өөрчилнө.'),
  ('💰','The Psychology of Money',              'Morgan Housel',     'Санхүү',        10900, 4.7, 1102, true,  'Мөнгөний талаарх буруу ойлголтуудыг арилгаж, зөв санхүүгийн сэтгэлгээг бий болгоно.'),
  ('🏦','The Intelligent Investor',             'Benjamin Graham',   'Санхүү',        13900, 4.9, 2210, false, 'Хөрөнгө оруулалтын библи. Уоррен Баффеттийн хамгийн их дуртай ном.'),
  ('🚀','Zero to One',                          'Peter Thiel',       'Бизнес',        11900, 4.6,  756, true,  'Стартапийн тухай хамгийн шинэлэг үзэл баримтлал. Монополь бизнес яагаад дэлхийг өөрчилдгийг тайлбарлана.'),
  ('💡','The Lean Startup',                     'Eric Ries',         'Бизнес',        13900, 4.5,  643, false, 'Стартап компаниудад зориулсан хялбар, шуурхай хөгжлийн арга зүй.'),
  ('🎪','Good to Great',                        'Jim Collins',       'Бизнес',        12900, 4.6,  892, false, 'Дундаж компани яагаад гайхалтай болдог вэ? 11 компанийн 5 жилийн судалгааны үр дүн.'),
  ('🧠','Thinking, Fast and Slow',              'Daniel Kahneman',   'Сэтгэл зүй',   12900, 4.7,  987, false, 'Хүний бодол, шийдвэр гаргалтын хоёр систем. Нобелийн шагналт эрдэмтний шилдэг бүтээл.'),
  ('🌊','The Power of Now',                     'Eckhart Tolle',     'Сэтгэл зүй',    8900, 4.5, 1543, false, 'Одоо цагт амьдрах, оюун санааны тайван байдлыг олох тухай дэлхий нийтэд алдартай ном.'),
  ('🌿','Atomic Habits',                        'James Clear',       'Хөгжил',        10900, 4.9, 2341, false, 'Жижиг дадал хэрхэн том амжилтад хүргэдэг вэ? Амьдралаа өөрчлөх практик аргуудыг агуулсан бестселлер.'),
  ('🎯','Deep Work',                            'Cal Newport',       'Хөгжил',         9900, 4.6,  834, false, 'Гүнзгий ажилладаг байх нь амжилтын гол нууц.'),
  ('⚡','7 Habits of Highly Effective People',  'Stephen Covey',     'Хөгжил',        11900, 4.8, 1876, false, 'Амжилттай хүмүүсийн 7 зуршлыг эзэмших арга зам.'),
  ('🔬','Sapiens',                              'Yuval Noah Harari', 'Шинжлэх ухаан', 14900, 4.8, 1876, false, 'Хүн төрөлхтний товч түүх. 300,000 жилийн хугацаанд Homo sapiens яагаад дэлхийн эзэн болсон бэ?'),
  ('🌌','A Brief History of Time',              'Stephen Hawking',   'Шинжлэх ухаан', 13900, 4.7, 1245, false, 'Цаг хугацаа, орчлон ертөнц, хар нүхний тухай физикийн хамгийн алдартай ном.')
on conflict do nothing;
