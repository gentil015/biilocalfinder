-- Photos of finished work that people keep from the Ideas page.
CREATE TABLE "saved_ideas" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "imageId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "saved_ideas_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "saved_ideas_userId_imageId_key" ON "saved_ideas"("userId", "imageId");
CREATE INDEX "saved_ideas_imageId_idx" ON "saved_ideas"("imageId");

ALTER TABLE "saved_ideas" ADD CONSTRAINT "saved_ideas_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "saved_ideas" ADD CONSTRAINT "saved_ideas_imageId_fkey" FOREIGN KEY ("imageId") REFERENCES "portfolio_images"("id") ON DELETE CASCADE ON UPDATE CASCADE;
