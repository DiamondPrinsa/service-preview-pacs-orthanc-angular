export interface StudySummary {
  studyInstanceUid: string;
  patientName: string | null;
  patientBirthDate: string | null;
  patientSex: string | null;
  studyDate: string | null;
  accessionNumber: string | null;
  modalitiesInStudy: string[];
  studyDescription: string | null;
  numberOfSeries: number | null;
  numberOfInstances: number | null;
}

export interface Pagination {
  limit: number;
  offset: number;
  returned: number;
  nextOffset: number | null;
}

export interface StudyPage {
  items: StudySummary[];
  pagination: Pagination;
}

export interface SeriesSummary {
  seriesInstanceUid: string;
  modality: string | null;
  seriesDescription: string | null;
  seriesNumber: number | null;
  numberOfInstances: number | null;
}

export interface SeriesPage {
  items: SeriesSummary[];
  pagination: Pagination;
}

export interface InstanceSummary {
  sopInstanceUid: string;
  sopClassUid: string | null;
  modality: string | null;
  instanceNumber: number | null;
  rows: number | null;
  columns: number | null;
  numberOfFrames: number | null;
}

export interface InstancePage {
  items: InstanceSummary[];
  pagination: Pagination;
}

export interface InstanceCapabilities {
  detectedType: string;
  originalDicomRetrievalAvailable: boolean;
  renderedImageAvailable: boolean;
  renderedImageReason: string | null;
  ecgWaveformPreviewAvailable: boolean;
  ecgWaveformPreviewReason: string | null;
}

export interface InstanceMetadata {
  studyInstanceUid: string;
  seriesInstanceUid: string;
  sopInstanceUid: string;
  sopClassUid: string | null;
  modality: string | null;
  instanceNumber: number | null;
  rows: number | null;
  columns: number | null;
  numberOfFrames: number | null;
  capabilities: InstanceCapabilities;
}

export interface StudySearchFilters {
  patientId?: string;
  accessionNumber?: string;
  studyDate?: string;
  modality?: string;
  limit: number;
  offset: number;
}

export interface ApiErrorEnvelope {
  error: {
    code: string;
    message: string;
    details?: {
      reason?: string;
      request_id?: string;
    } | null;
  };
}
