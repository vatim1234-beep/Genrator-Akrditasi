import { useEffect, useState } from 'react';
import { ArchiveView } from './components/ArchiveView';
import { Butir44CalculatorView } from './components/Butir44CalculatorView';
import { ButirSidebar } from './components/ButirSidebar';
import { ButirWorkspace, WorkspaceTab } from './components/ButirWorkspace';
import { DashboardView } from './components/DashboardView';
import { ProfileModal } from './components/ProfileModal';
import { AppSection, TopBar } from './components/TopBar';
import {
  DEFAULT_BUTIR_44,
  DEFAULT_MADRASAH_PROFILE,
  INSTRUMENT_BUTIR,
  INSTRUMENT_KOMPONEN,
} from './data/instrument2026';
import {
  AccreditationWorkspaceState,
  Butir44Data,
  CriterionAssessment,
  GeneratedEvidencePackage,
  MadrasahProfile,
} from './types/accreditation';

const STORAGE_KEY = 'akreditasi_madrasah_2026_v1';

function loadInitialState(): AccreditationWorkspaceState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<AccreditationWorkspaceState>;
      const storedProfile = parsed.profile;
      const profile =
        !storedProfile || storedProfile.namaMadrasah === 'MTs Al-Ikhlas Nusantara'
          ? DEFAULT_MADRASAH_PROFILE
          : storedProfile;
      return {
        profile,
        assessments: parsed.assessments ?? {},
        butir44: parsed.butir44 ?? DEFAULT_BUTIR_44,
        documents: Array.isArray(parsed.documents) ? parsed.documents : [],
      };
    }
  } catch {
    // Fallback to default state if storage unavailable
  }
  return {
    profile: DEFAULT_MADRASAH_PROFILE,
    assessments: {},
    butir44: DEFAULT_BUTIR_44,
    documents: [],
  };
}

export default function App() {
  const [workspace, setWorkspace] = useState<AccreditationWorkspaceState>(loadInitialState);
  const [activeSection, setActiveSection] = useState<AppSection>('dashboard');
  const [activeButirId, setActiveButirId] = useState<string>('1.1');
  const [activeButirTab, setActiveButirTab] = useState<WorkspaceTab>('eds');
  const [activeDocId, setActiveDocId] = useState<string | null>(null);
  const [profileModalOpen, setProfileModalOpen] = useState<boolean>(false);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState<boolean>(false);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(workspace));
    } catch {
      // Ignore quota errors
    }
  }, [workspace]);

  const activeButir =
    INSTRUMENT_BUTIR.find((b) => b.id === activeButirId) ?? INSTRUMENT_BUTIR[0];
  const activeKomponen =
    INSTRUMENT_KOMPONEN.find((k) => k.id === activeButir.komponenId) ??
    INSTRUMENT_KOMPONEN[0];

  const handleSelectButir = (
    butirId: string,
    tab: WorkspaceTab = 'eds',
    docId: string | null = null
  ) => {
    setActiveButirId(butirId);
    setActiveButirTab(tab);
    setActiveDocId(docId);
    setActiveSection('butir');
  };

  const handleUpdateCriterion = (
    butirId: string,
    criterionKode: string,
    assessment: CriterionAssessment
  ) => {
    setWorkspace((prev) => ({
      ...prev,
      assessments: {
        ...prev.assessments,
        [butirId]: {
          ...(prev.assessments[butirId] ?? {}),
          [criterionKode]: assessment,
        },
      },
    }));
  };

  const handleMarkAllTerpenuhi = (butirId: string) => {
    const target = INSTRUMENT_BUTIR.find((b) => b.id === butirId);
    if (!target) return;
    setWorkspace((prev) => {
      const existing = prev.assessments[butirId] ?? {};
      const updatedButir: Record<string, CriterionAssessment> = {};
      for (const k of target.kriteria) {
        updatedButir[k.kode] = {
          status: 'terpenuhi',
          catatan: existing[k.kode]?.catatan ?? '',
        };
      }
      return {
        ...prev,
        assessments: {
          ...prev.assessments,
          [butirId]: updatedButir,
        },
      };
    });
  };

  const handleSaveGeneratedDoc = (doc: GeneratedEvidencePackage) => {
    setWorkspace((prev) => ({
      ...prev,
      documents: [doc, ...prev.documents],
    }));
  };

  const handleUpdateDocument = (updated: GeneratedEvidencePackage) => {
    setWorkspace((prev) => ({
      ...prev,
      documents: prev.documents.map((d) => (d.id === updated.id ? updated : d)),
    }));
  };

  const handleDeleteDocument = (docId: string) => {
    setWorkspace((prev) => ({
      ...prev,
      documents: prev.documents.filter((d) => d.id !== docId),
    }));
  };

  const handleUpdateProfile = (updatedProfile: MadrasahProfile) => {
    setWorkspace((prev) => ({
      ...prev,
      profile: updatedProfile,
    }));
  };

  const handleUpdateButir44 = (updated44: Butir44Data) => {
    setWorkspace((prev) => ({
      ...prev,
      butir44: updated44,
    }));
  };

  const documentsForActiveButir = workspace.documents.filter(
    (d) => d.butirId === activeButir.id
  );

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      <TopBar
        activeSection={activeSection}
        onNavigate={(sec) => {
          setActiveSection(sec);
          if (sec === 'butir') {
            setActiveButirTab('eds');
          }
        }}
        onOpenProfile={() => setProfileModalOpen(true)}
        onToggleSidebar={() => setMobileSidebarOpen(true)}
      />

      <div className="flex-1 flex max-w-[1600px] w-full mx-auto">
        <ButirSidebar
          activeButirId={activeButir.id}
          isButirViewActive={activeSection === 'butir'}
          assessments={workspace.assessments}
          butir44Data={workspace.butir44}
          documents={workspace.documents}
          onSelectButir={(id) => handleSelectButir(id, 'eds')}
          mobileOpen={mobileSidebarOpen}
          onCloseMobile={() => setMobileSidebarOpen(false)}
        />

        <main className="flex-1 min-w-0 p-4 sm:p-6 lg:p-8 print:p-0">
          {activeSection === 'dashboard' && (
            <DashboardView
              profile={workspace.profile}
              assessments={workspace.assessments}
              butir44Data={workspace.butir44}
              documents={workspace.documents}
              onSelectButir={(id, tab) => handleSelectButir(id, tab ?? 'eds')}
              onOpenCalculator44={() => setActiveSection('kalkulator44')}
              onOpenProfile={() => setProfileModalOpen(true)}
            />
          )}

          {activeSection === 'butir' && (
            <ButirWorkspace
              butir={activeButir}
              komponen={activeKomponen}
              profile={workspace.profile}
              butirAssessments={workspace.assessments[activeButir.id] ?? {}}
              butir44Data={workspace.butir44}
              documentsForButir={documentsForActiveButir}
              activeTab={activeButirTab}
              activeDocId={activeDocId}
              onChangeTab={setActiveButirTab}
              onSelectDocId={setActiveDocId}
              onUpdateCriterion={(kode, assessment) =>
                handleUpdateCriterion(activeButir.id, kode, assessment)
              }
              onMarkAllTerpenuhi={() => handleMarkAllTerpenuhi(activeButir.id)}
              onSaveGeneratedDoc={handleSaveGeneratedDoc}
              onUpdateDocument={handleUpdateDocument}
              onSelectButir={(id) => handleSelectButir(id, 'eds')}
              onOpenCalculator44={() => setActiveSection('kalkulator44')}
            />
          )}

          {activeSection === 'kalkulator44' && (
            <Butir44CalculatorView
              data={workspace.butir44}
              onChange={handleUpdateButir44}
              onGenerateReport={() => handleSelectButir('4.4', 'generator')}
            />
          )}

          {activeSection === 'arsip' && (
            <ArchiveView
              documents={workspace.documents}
              profile={workspace.profile}
              workspaceState={workspace}
              onOpenDocument={(butirId, docId) =>
                handleSelectButir(butirId, 'preview', docId)
              }
              onDeleteDocument={handleDeleteDocument}
              onImportState={(imported) => setWorkspace(imported)}
            />
          )}
        </main>
      </div>

      {profileModalOpen && (
        <ProfileModal
          profile={workspace.profile}
          onSave={handleUpdateProfile}
          onClose={() => setProfileModalOpen(false)}
        />
      )}
    </div>
  );
}
