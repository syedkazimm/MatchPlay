-- CreateTable
CREATE TABLE "DateEdit" (
    "id" SERIAL NOT NULL,
    "adminId" INTEGER NOT NULL,
    "model" TEXT NOT NULL,
    "recordId" INTEGER NOT NULL,
    "field" TEXT NOT NULL,
    "oldValue" TIMESTAMP(3),
    "newValue" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "DateEdit_pkey" PRIMARY KEY ("id")
);
