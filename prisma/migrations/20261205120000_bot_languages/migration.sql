ALTER TABLE "Bot" ADD COLUMN "languages" TEXT[] DEFAULT ARRAY['en']::TEXT[],
ADD COLUMN "defaultLanguage" TEXT NOT NULL DEFAULT 'en',
ADD COLUMN "translations" JSONB;
