# Business Operations System

Küçük üreticiler için açık kaynak ERP. Bir işi ilk tekliften tahsil edilen faturaya kadar tek uygulamada izler: cari, sipariş, üretim, stok, kalite, sevkiyat, finans ve muhasebe.

Bir CNC torna atölyesinin günlük işinden doğdu.

[English](README.md)

![Genel bakış ekranı, demo verisiyle](docs/screenshots/overview.jpg)

## Bilinmesi gerekenler

- Ekranlar İngilizce açılır, Türkçe Ayarlar'dan seçilir.
- Basılan belgeler (teklif, fatura, irsaliye) Türkçedir.
- Vergi ve muhasebe Türkiye kurallarına göredir.
- Faturalar kayıttır; e-fatura göndermez.

## Kurulum

Node.js 22+ ve PostgreSQL 16+ gerekir.

```bash
git clone https://github.com/emirdnz/business-operations-system-project.git
cd business-operations-system-project
npm install
cp .env.example .env
docker compose up -d
npm run setup
npm run dev
```

Docker kullanmıyorsan `docker compose` satırını atla, kendi veritabanı adresini `.env` içindeki `DATABASE_URL` satırına yaz.

http://localhost:3000 adresini aç; ilk açılışta firma adını ve ilk yöneticiyi sen belirlersin. Hazır şifre yoktur.

## Demo verisi

`.env` içindeki veritabanı adını `business_ops_demo` yap, sonra:

```bash
npm run setup
npm run demo:data
npm run dev
```

Giriş: ad `Demo`, soyad `Demo`, şifre `demo123`. Betik yalnız adında `demo` geçen veritabanında çalışır.

Sunucuya kurulum ve yedekleme: [README.md › Self-hosting](README.md#self-hosting).

## Lisans

[MIT](LICENSE)
