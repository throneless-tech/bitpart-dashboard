-- the language a user chose for the dashboard and emails; null follows the browser
ALTER TABLE "User" ADD COLUMN "locale" TEXT;
