import { z } from "zod";

export const registerSchema = z.object({
  name: z.string().trim().min(2, "Nama minimal 2 karakter").max(80, "Nama maksimal 80 karakter"),
  email: z.string().trim().email("Format email tidak valid").max(120),
  password: z
    .string()
    .min(8, "Kata sandi minimal 8 karakter")
    .max(72, "Kata sandi maksimal 72 karakter"),
  segmentLabel: z.string().trim().max(40).optional().nullable(),
});

export const loginSchema = z.object({
  email: z.string().trim().email("Format email tidak valid"),
  password: z.string().min(1, "Kata sandi wajib diisi"),
});

export const pollOptionInputSchema = z.object({
  label: z.string().trim().min(1, "Label opsi wajib diisi").max(120, "Label maksimal 120 karakter"),
  description: z.string().trim().max(240).optional().nullable(),
  colorToken: z
    .string()
    .regex(/^#[0-9A-Fa-f]{6}$/)
    .optional(),
});

export const createPollSchema = z
  .object({
    title: z.string().trim().min(5, "Judul minimal 5 karakter").max(160, "Judul maksimal 160 karakter"),
    description: z.string().trim().max(800).optional().nullable(),
    votingType: z.enum(["SINGLE", "MULTIPLE", "RANKED", "RATING"]),
    accessMode: z.enum(["OPEN", "REGISTERED", "TOKEN_ONLY"]),
    resultVisibility: z.enum(["REALTIME", "AFTER_VOTE", "SEALED_UNTIL_CLOSE"]),
    status: z.enum(["DRAFT", "SCHEDULED", "ACTIVE"]).default("ACTIVE"),
    quorumTarget: z.coerce.number().int().min(1, "Kuorum minimal 1").max(100000).default(10),
    maxChoices: z.coerce.number().int().min(1).max(20).default(1),
    allowSegmentTag: z.boolean().default(false),
    segmentOptions: z.array(z.string().trim().min(1).max(40)).max(12).default([]),
    startsAt: z.string().datetime().optional().nullable(),
    endsAt: z.string().datetime().optional().nullable(),
    options: z
      .array(pollOptionInputSchema)
      .min(2, "Minimal 2 opsi pilihan")
      .max(12, "Maksimal 12 opsi pilihan"),
  })
  .superRefine((data, ctx) => {
    if (data.votingType === "MULTIPLE" && data.maxChoices < 2) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["maxChoices"],
        message: "Pilihan ganda memerlukan maksimal pilihan minimal 2",
      });
    }
    if (data.votingType === "MULTIPLE" && data.maxChoices > data.options.length) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["maxChoices"],
        message: "Maksimal pilihan tidak boleh melebihi jumlah opsi",
      });
    }
    if (data.startsAt && data.endsAt && Date.parse(data.endsAt) <= Date.parse(data.startsAt)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["endsAt"],
        message: "Waktu berakhir harus setelah waktu mulai",
      });
    }
  });

export const updatePollSchema = z.object({
  title: z.string().trim().min(5).max(160).optional(),
  description: z.string().trim().max(800).optional().nullable(),
  resultVisibility: z.enum(["REALTIME", "AFTER_VOTE", "SEALED_UNTIL_CLOSE"]).optional(),
  quorumTarget: z.coerce.number().int().min(1).max(100000).optional(),
  endsAt: z.string().datetime().optional().nullable(),
});

export const statusChangeSchema = z.object({
  status: z.enum(["DRAFT", "SCHEDULED", "ACTIVE", "PAUSED", "CLOSED", "ARCHIVED"]),
});

export const castVoteSchema = z.object({
  choices: z
    .array(
      z.object({
        optionId: z.string().min(1, "ID opsi wajib diisi"),
        rankPosition: z.number().int().min(1).max(20).optional().nullable(),
        ratingValue: z.number().int().min(1).max(5).optional().nullable(),
      }),
    )
    .min(1, "Pilih minimal satu opsi"),
  inviteCode: z.string().trim().max(40).optional().nullable(),
  segmentLabel: z.string().trim().max(40).optional().nullable(),
});

export const generateTokensSchema = z.object({
  count: z.coerce.number().int().min(1, "Minimal 1 token").max(200, "Maksimal 200 token per batch"),
  segmentLabel: z.string().trim().max(40).optional().nullable(),
});
