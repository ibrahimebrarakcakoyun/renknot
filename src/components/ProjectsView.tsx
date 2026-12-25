import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  Edit3,
  FolderKanban,
  GitBranch,
  Plus,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import {
  AppLanguage,
  Diagram,
  Note,
  NoteColorId,
  Project,
} from '../types/note';
import { getNoteColorTheme, NOTE_COLORS } from '../lib/colors';
import { getFeatureStrings } from '../lib/featureStrings';
import { getTranslations } from '../lib/i18n';
import { getAutoTitleForNote } from '../lib/noteTitle';
import { NoteCard } from './NoteCard';
import { ConfirmDialog } from './ConfirmDialog';

interface ProjectsViewProps {
  projects: Project[];
  notes: Note[];
  diagrams: Diagram[];
  language?: AppLanguage;
  activeProjectId: string | null;
  onSelectProject: (id: string | null) => void;
  onSaveProject: (project: Project) => void;
  onDeleteProject: (id: string) => void;
  onCreateNoteInProject: (projectId: string) => void;
  onAssignNoteToProject: (noteId: string, projectId: string | null) => void;
  onCreateDiagramInProject: (projectId: string) => void;
  onAutoGenerateProjectDiagram: (project: Project) => void;
  onOpenDiagram: (diagramId: string, projectId: string) => void;
  onOpenNote: (note: Note) => void;
  onTogglePin: (noteId: string) => void;
  onToggleChecklistItem: (noteId: string, itemId: string) => void;
  onArchive: (noteId: string) => void;
  onTrash: (noteId: string) => void;
  onRestore: (noteId: string) => void;
  onPermanentDelete: (noteId: string) => void;
  onDropFilesOnCard: (noteId: string, files: FileList) => void;
}

export const ProjectsView: React.FC<ProjectsViewProps> = ({
  projects,
  notes,
  diagrams,
  language,
  activeProjectId,
  onSelectProject,
  onSaveProject,
  onDeleteProject,
  onCreateNoteInProject,
  onAssignNoteToProject,
  onCreateDiagramInProject,
  onAutoGenerateProjectDiagram,
  onOpenDiagram,
  onOpenNote,
  onTogglePin,
  onToggleChecklistItem,
  onArchive,
  onTrash,
  onRestore,
  onPermanentDelete,
  onDropFilesOnCard,
}) => {
  const f = getFeatureStrings(language);
  const t = getTranslations(language);

  const [showModal, setShowModal] = useState(false);
  const [editingProject, setEditingProject] = useState<Project | null>(null);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [color, setColor] = useState<NoteColorId>('blue');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [assignNoteId, setAssignNoteId] = useState('');

  const activeNotes = useMemo(() => notes.filter((n) => !n.trashed), [notes]);
  const activeProject = useMemo(
    () => projects.find((p) => p.id === activeProjectId) ?? null,
    [projects, activeProjectId]
  );

  const openCreateModal = () => {
    setEditingProject(null);
    setName('');
    setDescription('');
    setColor(NOTE_COLORS[projects.length % NOTE_COLORS.length].id);
    setShowModal(true);
  };

  const openEditModal = (project: Project) => {
    setEditingProject(project);
    setName(project.name);
    setDescription(project.description);
    setColor(project.color);
    setShowModal(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    const now = Date.now();
    const project: Project = editingProject
      ? { ...editingProject, name: name.trim(), description: description.trim(), color, updatedAt: now }
      : {
          id: `proj_${now}_${Math.random().toString(36).slice(2, 6)}`,
          name: name.trim(),
          description: description.trim(),
          color,
          createdAt: now,
          updatedAt: now,
        };
    onSaveProject(project);
    setShowModal(false);
    if (!editingProject) {
      onSelectProject(project.id);
    }
  };

  const pendingDelete = projects.find((p) => p.id === confirmDeleteId);

  if (activeProject) {
    const projectNotes = activeNotes.filter((n) => n.projectId === activeProject.id);
    const otherNotes = activeNotes.filter((n) => n.projectId !== activeProject.id);
    const projectDiagrams = diagrams.filter((d) => d.projectId === activeProject.id);
    const pColor = getNoteColorTheme(activeProject.color);

    return (
      <div className="space-y-6">
        {/* Project Header */}
        <div
          className={`rounded-2xl border p-5 flex flex-wrap items-start justify-between gap-4 ${pColor.surfaceLight} ${pColor.surfaceDark} ${pColor.borderLight} ${pColor.borderDark}`}
        >
          <div className="flex items-start gap-3 min-w-0">
            <button
              type="button"
              onClick={() => onSelectProject(null)}
              className="p-2 rounded-xl bg-black/10 dark:bg-white/10 hover:bg-black/15 dark:hover:bg-white/15 shrink-0"
              title={f.backToProjects}
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <div className="min-w-0">
              <h2 className={`font-display font-bold text-xl truncate ${pColor.textLight} ${pColor.textDark}`}>
                {activeProject.name}
              </h2>
              {activeProject.description && (
                <p className={`text-xs mt-1 ${pColor.mutedLight} ${pColor.mutedDark}`}>
                  {activeProject.description}
                </p>
              )}
              <p className={`text-[11px] font-mono mt-2 ${pColor.mutedLight} ${pColor.mutedDark}`}>
                {f.notesCount(projectNotes.length)} · {f.diagramsCount(projectDiagrams.length)}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => onCreateNoteInProject(activeProject.id)}
              className="px-3.5 py-2 rounded-xl bg-stone-900 dark:bg-amber-400 text-white dark:text-stone-950 text-xs font-bold flex items-center gap-1.5"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{f.newNoteInProject}</span>
            </button>
            <button
              type="button"
              onClick={() => onCreateDiagramInProject(activeProject.id)}
              className="px-3.5 py-2 rounded-xl border border-black/15 dark:border-white/20 bg-white/70 dark:bg-black/50 text-xs font-bold flex items-center gap-1.5"
            >
              <GitBranch className="w-3.5 h-3.5" />
              <span>{f.newDiagramInProject}</span>
            </button>
            <button
              type="button"
              onClick={() => onAutoGenerateProjectDiagram(activeProject)}
              className="px-3.5 py-2 rounded-xl bg-amber-400/90 text-stone-950 text-xs font-bold flex items-center gap-1.5"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>{f.autoDiagramFromProject}</span>
            </button>
            <button
              type="button"
              onClick={() => openEditModal(activeProject)}
              className="p-2 rounded-xl bg-black/10 dark:bg-white/10 hover:bg-black/15"
              title={f.editProject}
            >
              <Edit3 className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setConfirmDeleteId(activeProject.id)}
              className="p-2 rounded-xl bg-rose-500/15 text-rose-700 dark:text-rose-300 hover:bg-rose-500/25"
              title={f.deleteProject}
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Project Diagrams */}
        <section className="space-y-3">
          <h3 className="font-display font-bold text-sm text-stone-900 dark:text-stone-100 flex items-center gap-2">
            <GitBranch className="w-4 h-4 text-amber-500" />
            <span>
              {f.projectDiagramsHeading} ({projectDiagrams.length})
            </span>
          </h3>
          {projectDiagrams.length === 0 ? (
            <p className="text-xs text-stone-500 dark:text-stone-400 rounded-xl border border-dashed border-stone-300 dark:border-white/15 p-4">
              {f.noProjectDiagrams}
            </p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {projectDiagrams.map((d) => (
                <button
                  key={d.id}
                  type="button"
                  onClick={() => onOpenDiagram(d.id, activeProject.id)}
                  className="p-3.5 rounded-xl border border-stone-200 dark:border-white/10 bg-white dark:bg-[#090909] text-left hover:border-amber-400 transition-colors"
                >
                  <p className="font-display font-bold text-sm text-stone-900 dark:text-stone-100 truncate">
                    {d.title}
                  </p>
                  <p className="text-[11px] text-stone-500 dark:text-stone-400 mt-0.5">
                    {d.layout === 'mindmap' ? f.layoutMindmap : f.layoutFlow} ·{' '}
                    {f.diagramCountNodes(d.nodes.length)}
                  </p>
                </button>
              ))}
            </div>
          )}
        </section>

        {/* Project Notes */}
        <section className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-display font-bold text-sm text-stone-900 dark:text-stone-100">
              {f.projectNotesHeading} ({projectNotes.length})
            </h3>
            {otherNotes.length > 0 && (
              <div className="flex items-center gap-1.5">
                <select
                  value={assignNoteId}
                  onChange={(e) => setAssignNoteId(e.target.value)}
                  className="max-w-[200px] px-2.5 py-1.5 rounded-lg border border-stone-200 dark:border-white/15 bg-white dark:bg-[#090909] text-xs text-stone-800 dark:text-stone-200"
                >
                  <option value="">{f.selectNoteToAssign}</option>
                  {otherNotes.map((n) => (
                    <option key={n.id} value={n.id}>
                      {n.title.trim() || getAutoTitleForNote(n) || t.untitledNote}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  disabled={!assignNoteId}
                  onClick={() => {
                    if (assignNoteId) {
                      onAssignNoteToProject(assignNoteId, activeProject.id);
                      setAssignNoteId('');
                    }
                  }}
                  className="px-3 py-1.5 rounded-lg bg-stone-900 dark:bg-amber-400 disabled:opacity-40 text-white dark:text-stone-950 text-xs font-semibold"
                >
                  {f.assignExistingNote}
                </button>
              </div>
            )}
          </div>

          {projectNotes.length === 0 ? (
            <p className="text-xs text-stone-500 dark:text-stone-400 rounded-xl border border-dashed border-stone-300 dark:border-white/15 p-6 text-center">
              {f.noProjectNotes}
            </p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {projectNotes.map((note) => (
                <NoteCard
                  key={note.id}
                  note={note}
                  layout="grid"
                  language={language}
                  projectName={activeProject.name}
                  projectColor={activeProject.color}
                  onOpen={onOpenNote}
                  onTogglePin={onTogglePin}
                  onToggleChecklistItem={onToggleChecklistItem}
                  onArchive={onArchive}
                  onTrash={onTrash}
                  onRestore={onRestore}
                  onPermanentDelete={onPermanentDelete}
                  onDropFiles={onDropFilesOnCard}
                />
              ))}
            </div>
          )}
        </section>

        {/* Edit / Delete Dialogs */}
        {showModal && (
          <ProjectFormModal
            editing={editingProject}
            name={name}
            description={description}
            color={color}
            language={language}
            onChangeName={setName}
            onChangeDescription={setDescription}
            onChangeColor={setColor}
            onSubmit={handleSubmit}
            onClose={() => setShowModal(false)}
          />
        )}

        <ConfirmDialog
          open={Boolean(pendingDelete)}
          language={language}
          title={f.deleteProject}
          description={f.deleteProjectConfirm(pendingDelete?.name || '')}
          confirmLabel={t.deleteLabel}
          variant="danger"
          onConfirm={() => {
            if (confirmDeleteId) {
              onDeleteProject(confirmDeleteId);
              if (activeProjectId === confirmDeleteId) onSelectProject(null);
            }
            setConfirmDeleteId(null);
          }}
          onCancel={() => setConfirmDeleteId(null)}
        />
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="font-display font-bold text-xl text-stone-900 dark:text-stone-100 flex items-center gap-2">
            <FolderKanban className="w-5 h-5 text-amber-500" />
            <span>{f.projectsTitle}</span>
          </h2>
          <p className="text-xs text-stone-500 dark:text-stone-400 mt-1">
            {f.projectsSubtitle}
          </p>
        </div>

        <button
          type="button"
          data-tour="projects-add"
          onClick={openCreateModal}
          className="min-h-[40px] px-4 py-2 rounded-xl bg-stone-900 dark:bg-amber-400 text-white dark:text-stone-950 text-xs font-bold flex items-center gap-1.5 hover:opacity-90"
        >
          <Plus className="w-4 h-4" />
          <span>{f.newProject}</span>
        </button>
      </div>

      {projects.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-stone-300 dark:border-white/15 py-16 px-6 text-center bg-white/60 dark:bg-[#090909]/60 space-y-3">
          <FolderKanban className="w-10 h-10 mx-auto text-stone-400" />
          <h3 className="font-display font-bold text-base text-stone-800 dark:text-stone-200">
            {f.noProjectsTitle}
          </h3>
          <p className="text-xs text-stone-500 dark:text-stone-400 max-w-md mx-auto">
            {f.noProjectsDesc}
          </p>
          <button
            type="button"
            onClick={openCreateModal}
            className="mt-2 inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-stone-900 dark:bg-amber-400 text-white dark:text-stone-950 text-xs font-bold"
          >
            <Plus className="w-4 h-4" />
            <span>{f.newProject}</span>
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {projects.map((proj) => {
            const pColor = getNoteColorTheme(proj.color);
            const nCount = activeNotes.filter((n) => n.projectId === proj.id).length;
            const dCount = diagrams.filter((d) => d.projectId === proj.id).length;
            return (
              <div
                key={proj.id}
                onClick={() => onSelectProject(proj.id)}
                className={`group rounded-2xl border overflow-hidden cursor-pointer hover:-translate-y-0.5 transition-all ${pColor.surfaceLight} ${pColor.surfaceDark} ${pColor.borderLight} ${pColor.borderDark}`}
              >
                <div className={`h-2.5 ${pColor.headerLight} ${pColor.headerDark}`} />
                <div className="p-4 space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <h3 className={`font-display font-bold text-base truncate ${pColor.textLight} ${pColor.textDark}`}>
                      {proj.name}
                    </h3>
                    <div
                      className="flex items-center gap-0.5 opacity-80 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <button
                        type="button"
                        onClick={() => openEditModal(proj)}
                        className="p-1.5 rounded-lg hover:bg-black/10 dark:hover:bg-white/10"
                        title={f.editProject}
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(proj.id)}
                        className="p-1.5 rounded-lg text-rose-600 dark:text-rose-400 hover:bg-rose-500/15"
                        title={f.deleteProject}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                  {proj.description && (
                    <p className={`text-xs line-clamp-2 ${pColor.mutedLight} ${pColor.mutedDark}`}>
                      {proj.description}
                    </p>
                  )}
                  <div className={`pt-2 border-t border-black/5 dark:border-white/10 flex items-center gap-3 text-[11px] font-mono ${pColor.mutedLight} ${pColor.mutedDark}`}>
                    <span>{f.notesCount(nCount)}</span>
                    <span>·</span>
                    <span>{f.diagramsCount(dCount)}</span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {showModal && (
        <ProjectFormModal
          editing={editingProject}
          name={name}
          description={description}
          color={color}
          language={language}
          onChangeName={setName}
          onChangeDescription={setDescription}
          onChangeColor={setColor}
          onSubmit={handleSubmit}
          onClose={() => setShowModal(false)}
        />
      )}

      <ConfirmDialog
        open={Boolean(pendingDelete)}
        language={language}
        title={f.deleteProject}
        description={f.deleteProjectConfirm(pendingDelete?.name || '')}
        confirmLabel={t.deleteLabel}
        variant="danger"
        onConfirm={() => {
          if (confirmDeleteId) onDeleteProject(confirmDeleteId);
          setConfirmDeleteId(null);
        }}
        onCancel={() => setConfirmDeleteId(null)}
      />
    </div>
  );
};

interface ProjectFormModalProps {
  editing: Project | null;
  name: string;
  description: string;
  color: NoteColorId;
  language?: AppLanguage;
  onChangeName: (v: string) => void;
  onChangeDescription: (v: string) => void;
  onChangeColor: (v: NoteColorId) => void;
  onSubmit: (e: React.FormEvent) => void;
  onClose: () => void;
}

const ProjectFormModal: React.FC<ProjectFormModalProps> = ({
  editing,
  name,
  description,
  color,
  language,
  onChangeName,
  onChangeDescription,
  onChangeColor,
  onSubmit,
  onClose,
}) => {
  const f = getFeatureStrings(language);
  const t = getTranslations(language);
  return (
    <div
      className="fixed inset-0 z-[65] bg-black/60 backdrop-blur-xs flex items-center justify-center p-4"
      onClick={onClose}
    >
      <form
        onSubmit={onSubmit}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-2xl border border-stone-200 dark:border-white/15 bg-white dark:bg-[#090909] p-5 space-y-4 shadow-2xl"
      >
        <div className="flex items-center justify-between gap-2">
          <h3 className="font-display font-bold text-base text-stone-900 dark:text-stone-100">
            {editing ? f.editProject : f.newProject}
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-stone-100 dark:hover:bg-white/10"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="space-y-1.5">
          <label className="text-xs font-semibold text-stone-700 dark:text-stone-300">
            {f.projectNameLabel}
          </label>
          <input
            type="text"
            required
            value={name}
            onChange={(e) => onChangeName(e.target.value)}
            placeholder={f.projectNamePlaceholder}
            className="w-full px-3 py-2 rounded-xl border border-stone-200 dark:border-white/15 bg-stone-50 dark:bg-black text-sm text-stone-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-amber-400"
          />
        </div>

        <div className="space-y-1.5">
          <label className="text-xs font-semibold text-stone-700 dark:text-stone-300">
            {f.projectDescLabel}
          </label>
          <textarea
            rows={3}
            value={description}
            onChange={(e) => onChangeDescription(e.target.value)}
            placeholder={f.projectDescPlaceholder}
            className="w-full px-3 py-2 rounded-xl border border-stone-200 dark:border-white/15 bg-stone-50 dark:bg-black text-xs text-stone-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-amber-400"
          />
        </div>

        <div className="space-y-1.5">
          <label className="text-xs font-semibold text-stone-700 dark:text-stone-300">
            {f.projectColorLabel}
          </label>
          <div className="flex flex-wrap gap-2">
            {NOTE_COLORS.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => onChangeColor(c.id)}
                className={`w-7 h-7 rounded-full border-2 transition-transform ${
                  color === c.id
                    ? 'scale-110 border-stone-900 dark:border-white'
                    : 'border-transparent'
                }`}
                style={{ backgroundColor: c.swatch }}
              />
            ))}
          </div>
        </div>

        <div className="flex items-center justify-end gap-2 pt-1">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl text-xs font-semibold text-stone-600 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-white/10"
          >
            {t.cancel}
          </button>
          <button
            type="submit"
            className="px-4 py-2 rounded-xl bg-stone-900 dark:bg-amber-400 text-white dark:text-stone-950 text-xs font-bold"
          >
            {t.save}
          </button>
        </div>
      </form>
    </div>
  );
};
