export type MediaType = "photo" | "video" | "both";
export type TransactionStatus = "PENDING" | "APPROVED" | "REJECTED";

export interface EventSettings {
  eventName: string;
  eventSubtitle: string;
  votingOpen: boolean;
  votingOpenManual?: boolean;
  deadlineIso: string;
  deadlinePassed?: boolean;
  leaderboardVisible: boolean;
  pricePerVote: number;
  quickVoteOptions: number[];
  maxVotePerTx: number;
  qrisImageUrl: string;
  bankName: string;
  accountNumber: string;
  accountHolder: string;
}

export interface CategoryItem {
  id: string;
  nama: string;
  tipeMedia: MediaType;
  deskripsi: string;
  urutan: number;
  aktif: boolean;
}

export interface PublicCandidate {
  id: string;
  kategoriId: string;
  kategoriNama: string;
  tipeMedia: MediaType;
  nomorUrut: string;
  nama: string;
  asal: string;
  judulKarya: string;
  deskripsi: string;
  fotoUrl: string;
  videoUrl: string;
  totalVotes?: number;
}

export interface AdminCandidate extends PublicCandidate {
  aktif: boolean;
  createdAt: string;
  totalVotes: number;
  totalNominal: number;
}

export interface LeaderboardEntry {
  id: string;
  kategoriId: string;
  kategoriNama: string;
  nomorUrut: string;
  nama: string;
  asal: string;
  judulKarya: string;
  fotoUrl: string;
  totalVotes: number;
  percentage: number;
  rank: number;
  totalNominal?: number;
}

export interface LeaderboardSection {
  kategoriId: string;
  kategoriNama: string;
  tipeMedia: MediaType;
  totalVotesCategory: number;
  entries: LeaderboardEntry[];
}

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  hasMore?: boolean;
}

export interface PublicDataResponse {
  settings: EventSettings;
  categories: CategoryItem[];
  leaderboardVisible: boolean;
  leaderboard: LeaderboardSection[];
  totalVotesPublic: number | null;
  candidates: PublicCandidate[];
  pagination: PaginationMeta;
  serverTimeIso: string;
}

export interface SupportWallItem {
  kodeTransaksi: string;
  waktuTransaksi: string;
  kandidatId: string;
  namaKandidat: string;
  kategoriNama: string;
  displayName: string;
  isAnonim: boolean;
  pesanDukungan: string;
  jumlahVote: number;
}

export interface SupportWallResponse {
  items: SupportWallItem[];
  pagination: PaginationMeta;
}

export interface ReceiptData {
  kodeTransaksi: string;
  waktuTransaksi: string;
  kandidatId: string;
  namaKandidat: string;
  kategoriNama: string;
  displayName: string;
  isAnonim: boolean;
  pesanDukungan: string;
  jumlahVote: number;
  hargaSatuan: number;
  totalNominal: number;
  status: TransactionStatus;
  catatanAdmin: string;
  verifiedAt: string;
}

export interface AdminKpis {
  totalFundsApproved: number;
  totalVotesApproved: number;
  pendingCount: number;
  approvedCount: number;
  rejectedCount: number;
  totalCandidates: number;
  votingOpen: boolean;
  votingOpenManual: boolean;
  deadlinePassed: boolean;
  leaderboardVisible: boolean;
}

export interface AdminOverviewResponse {
  kpis: AdminKpis;
  leaderboard: LeaderboardSection[];
  categories: CategoryItem[];
  candidates: AdminCandidate[];
  settings: EventSettings;
  serverTimeIso: string;
}

export interface AdminTransactionItem {
  kodeTransaksi: string;
  waktuTransaksi: string;
  kandidatId: string;
  namaKandidat: string;
  kategoriId: string;
  kategoriNama: string;
  namaVoter: string;
  isAnonim: boolean;
  noWhatsApp: string;
  pesanDukungan: string;
  jumlahVote: number;
  hargaSatuan: number;
  totalNominal: number;
  buktiBayarUrl: string;
  status: TransactionStatus;
  catatanAdmin: string;
  verifiedAt: string;
}

export interface AdminTransactionsResponse {
  items: AdminTransactionItem[];
  counts: {
    ALL: number;
    PENDING: number;
    APPROVED: number;
    REJECTED: number;
  };
  pagination: PaginationMeta;
}
