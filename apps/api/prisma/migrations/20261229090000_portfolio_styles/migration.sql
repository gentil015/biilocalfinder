-- Portfolios that fit the trade: answers and a link on a project, a name on a photo.
ALTER TABLE "portfolios" ADD COLUMN "details" JSONB, ADD COLUMN "link" TEXT;
ALTER TABLE "portfolio_images" ADD COLUMN "caption" TEXT;
