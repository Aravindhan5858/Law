ALTER TABLE "Submission" ADD COLUMN "userId" TEXT;
CREATE INDEX "Submission_userId_idx" ON "Submission"("userId");
