import { useEffect, useMemo, useState } from 'react';
import { ArrowRight, Check, Edit3, FileText, HelpCircle, Plus, Trash2 } from 'lucide-react';
import { makeSafeId } from '../lib/careerStore';
import { CANONICAL_SKILLS, SKILL_BY_ID } from '../shared/skills';
import type {
  Accomplishment,
  CareerGraph,
  CareerRole,
  GraphMatchResult,
  JobGraph,
  JobRequirement,
  OwnershipVerb,
} from '../shared/types';

interface CareerGraphViewProps {
  career: CareerGraph;
  userId: string;
  activeJob: JobGraph | null;
  matchResult: GraphMatchResult | null;
  highlightedAccId?: string | null;
  onClearHighlight?: () => void;
  onAddRole: (role: CareerRole) => Promise<void>;
  onAddAccomplishment: (acc: Accomplishment) => Promise<void>;
  onUpdateAccomplishment: (acc: Accomplishment) => void;
  onDeleteAccomplishment: (accId: string) => void;
  onLaunchGapInterview: (req: JobRequirement) => void;
  onOpenNewStory: () => void;
  onOpenQuickWin: () => void;
}

type SelectedNode =
  | { type: 'role'; role: CareerRole }
  | { type: 'acc'; acc: Accomplishment }
  | { type: 'skill'; skillId: string }
  | { type: 'req'; req: JobRequirement }
  | null;

export function CareerGraphView({
  career,
  userId,
  activeJob,
  matchResult,
  highlightedAccId,
  onClearHighlight,
  onAddRole,
  onAddAccomplishment,
  onUpdateAccomplishment,
  onDeleteAccomplishment,
  onLaunchGapInterview,
  onOpenNewStory,
  onOpenQuickWin,
}: CareerGraphViewProps) {
  const [selected, setSelected] = useState<SelectedNode>(null);
  const [editingAcc, setEditingAcc] = useState<Accomplishment | null>(null);
  const [showJobOverlay, setShowJobOverlay] = useState<boolean>(true);
  const [showAddRole, setShowAddRole] = useState(false);
  const [roleForm, setRoleForm] = useState({
    title: '',
    organization: '',
    domain: '',
    start: '',
    end: 'Present',
    summary: '',
  });
  const [savingRole, setSavingRole] = useState(false);

  const [addingAccForRoleId, setAddingAccForRoleId] = useState<string | null>(null);
  const [accForm, setAccForm] = useState({
    what: '',
    how: '',
    outcome: '',
    ownershipVerb: 'led' as OwnershipVerb,
    skillId: CANONICAL_SKILLS[0].id,
  });
  const [savingAcc, setSavingAcc] = useState(false);

  async function handleCreateRole(e: React.FormEvent) {
    e.preventDefault();
    if (!roleForm.title.trim() || !roleForm.organization.trim()) return;
    setSavingRole(true);
    try {
      const newRole: CareerRole = {
        id: makeSafeId('role'),
        userId,
        title: roleForm.title.trim(),
        organization: roleForm.organization.trim(),
        clientOrganization: '',
        domain: roleForm.domain.trim(),
        start: roleForm.start.trim(),
        end: roleForm.end.trim() || 'Present',
        summary: roleForm.summary.trim(),
      };
      await onAddRole(newRole);
      setRoleForm({ title: '', organization: '', domain: '', start: '', end: 'Present', summary: '' });
      setShowAddRole(false);
      setSelected({ type: 'role', role: newRole });
    } finally {
      setSavingRole(false);
    }
  }

  async function handleCreateAccomplishment(e: React.FormEvent, roleId: string) {
    e.preventDefault();
    if (!accForm.what.trim()) return;
    setSavingAcc(true);
    try {
      const newAcc: Accomplishment = {
        id: makeSafeId('acc'),
        userId,
        roleId,
        what: accForm.what.trim(),
        how: accForm.how.trim(),
        outcome: accForm.outcome.trim(),
        ownershipVerb: accForm.ownershipVerb,
        skills: [
          {
            skillId: accForm.skillId,
            weight: 2,
            reason: 'Directly demonstrated in this accomplishment.',
          },
        ],
        tools: [],
        missingMetrics: accForm.outcome.trim() ? [] : ['Add a measurable result if available'],
        notes: [],
        rawText: accForm.what.trim(),
      };
      await onAddAccomplishment(newAcc);
      setAccForm({
        what: '',
        how: '',
        outcome: '',
        ownershipVerb: 'led',
        skillId: CANONICAL_SKILLS[0].id,
      });
      setAddingAccForRoleId(null);
      setSelected({ type: 'acc', acc: newAcc });
    } finally {
      setSavingAcc(false);
    }
  }

  useEffect(() => {
    if (!highlightedAccId) return;
    const found = career.accomplishments.find((a) => a.id === highlightedAccId);
    if (found) {
      setEditingAcc(null);
      setSelected({ type: 'acc', acc: found });
    }
  }, [highlightedAccId, career.accomplishments]);

  const overlayActive = Boolean(activeJob && matchResult && showJobOverlay);

  const layout = useMemo(() => {
    const col1X = 20;
    const col1W = 210;
    const col2X = 285;
    const col2W = 245;
    const col3X = 590;
    const col3W = 215;
    const col4X = 865;
    const col4W = 235;

    const roleMap = new Map<string, { role: CareerRole; x: number; y: number; h: number }>();
    const accNodes: { acc: Accomplishment; x: number; y: number; h: number }[] = [];

    let cursorY = 48;
    const accH = 56;
    const accGap = 12;
    const roleGroupGap = 24;

    // Position Accomplishments grouped by Role so edges stay clean and untangled
    for (const role of career.roles) {
      const roleAccs = career.accomplishments.filter((a) => a.roleId === role.id);
      const groupStartY = cursorY;
      if (roleAccs.length === 0) {
        roleMap.set(role.id, { role, x: col1X, y: groupStartY, h: 66 });
        cursorY += 66 + roleGroupGap;
      } else {
        for (const acc of roleAccs) {
          accNodes.push({ acc, x: col2X, y: cursorY, h: accH });
          cursorY += accH + accGap;
        }
        const groupEndY = cursorY - accGap;
        const midY = (groupStartY + groupEndY) / 2;
        const roleH = 68;
        roleMap.set(role.id, {
          role,
          x: col1X,
          y: Math.max(groupStartY, midY - roleH / 2),
          h: roleH,
        });
        cursorY += roleGroupGap;
      }
    }

    const accById = new Map(accNodes.map((n) => [n.acc.id, n]));

    // Collect all skills used in career graph + any gap skills from activeJob
    const skillAccYs = new Map<string, number[]>();
    for (const node of accNodes) {
      for (const s of node.acc.skills) {
        const list = skillAccYs.get(s.skillId) ?? [];
        list.push(node.y + node.h / 2);
        skillAccYs.set(s.skillId, list);
      }
    }

    if (overlayActive && activeJob) {
      for (const req of activeJob.requirements) {
        if (!skillAccYs.has(req.skillId)) {
          skillAccYs.set(req.skillId, [99999]);
        }
      }
    }

    // Order skills by average Y height of proving accomplishments (#9) to minimize crossing lines
    const sortedSkillIds = Array.from(skillAccYs.entries())
      .map(([skillId, ys]) => ({
        skillId,
        avgY: ys.reduce((sum, y) => sum + y, 0) / ys.length,
      }))
      .sort((a, b) => a.avgY - b.avgY)
      .map((item) => item.skillId);

    const skillH = 38;
    const skillGap = 10;
    const skillNodes = sortedSkillIds.map((skillId, idx) => ({
      skillId,
      name: SKILL_BY_ID[skillId]?.name ?? skillId,
      x: col3X,
      y: 48 + idx * (skillH + skillGap),
      h: skillH,
    }));

    const skillById = new Map(skillNodes.map((n) => [n.skillId, n]));

    // Column 4: Job Requirements ordered to match their connected skill node Y
    const reqNodes =
      overlayActive && activeJob
        ? [...activeJob.requirements]
            .sort((a, b) => {
              const ay = skillById.get(a.skillId)?.y ?? 9999;
              const by = skillById.get(b.skillId)?.y ?? 9999;
              return ay - by;
            })
            .map((req, idx) => ({
              req,
              x: col4X,
              y: 48 + idx * (44 + 10),
              h: 44,
            }))
        : [];

    const maxRoleY = Math.max(200, ...Array.from(roleMap.values()).map((r) => r.y + r.h));
    const maxAccY = Math.max(200, ...accNodes.map((a) => a.y + a.h));
    const maxSkillY = Math.max(200, ...skillNodes.map((s) => s.y + s.h));
    const maxReqY = Math.max(200, ...reqNodes.map((r) => r.y + r.h));

    const svgHeight = Math.max(maxRoleY, maxAccY, maxSkillY, maxReqY) + 40;
    const svgWidth = overlayActive ? col4X + col4W + 24 : col3X + col3W + 24;

    return {
      col1X,
      col1W,
      col2X,
      col2W,
      col3X,
      col3W,
      col4X,
      col4W,
      roleNodes: Array.from(roleMap.values()),
      accNodes,
      accById,
      skillNodes,
      skillById,
      reqNodes,
      svgWidth,
      svgHeight,
    };
  }, [career, activeJob, overlayActive]);

  // Determine which nodes/edges are in the active path
  const highlightedSet = useMemo(() => {
    const roles = new Set<string>();
    const accs = new Set<string>();
    const skills = new Set<string>();
    const reqs = new Set<string>();

    const effectiveAccId =
      selected?.type === 'acc' ? selected.acc.id : highlightedAccId ?? null;

    if (selected?.type === 'role') {
      roles.add(selected.role.id);
      for (const acc of career.accomplishments) {
        if (acc.roleId === selected.role.id) {
          accs.add(acc.id);
          acc.skills.forEach((s) => skills.add(s.skillId));
        }
      }
      if (activeJob) {
        activeJob.requirements.forEach((r) => {
          if (skills.has(r.skillId)) reqs.add(r.skillId);
        });
      }
    } else if (effectiveAccId) {
      const acc = career.accomplishments.find((a) => a.id === effectiveAccId);
      if (acc) {
        accs.add(acc.id);
        roles.add(acc.roleId);
        acc.skills.forEach((s) => {
          skills.add(s.skillId);
          if (activeJob?.requirements.some((r) => r.skillId === s.skillId)) {
            reqs.add(s.skillId);
          }
        });
      }
    } else if (selected?.type === 'skill' || selected?.type === 'req') {
      const targetSkillId = selected.type === 'skill' ? selected.skillId : selected.req.skillId;
      skills.add(targetSkillId);
      if (activeJob?.requirements.some((r) => r.skillId === targetSkillId)) {
        reqs.add(targetSkillId);
      }
      for (const acc of career.accomplishments) {
        if (acc.skills.some((s) => s.skillId === targetSkillId)) {
          accs.add(acc.id);
          roles.add(acc.roleId);
        }
      }
    }

    return {
      active: Boolean(selected || highlightedAccId),
      roles,
      accs,
      skills,
      reqs,
    };
  }, [selected, highlightedAccId, career.accomplishments, activeJob]);

  function bezierPath(x1: number, y1: number, x2: number, y2: number): string {
    const dx = (x2 - x1) * 0.5;
    return `M ${x1} ${y1} C ${x1 + dx} ${y1}, ${x2 - dx} ${y2}, ${x2} ${y2}`;
  }

  const reqSkillSet = useMemo(
    () => new Set(activeJob?.requirements.map((r) => r.skillId) ?? []),
    [activeJob]
  );

  const gapSkillSet = useMemo(
    () => new Set(matchResult?.gaps.map((g) => g.requirement.skillId) ?? []),
    [matchResult]
  );

  const addRoleFormCard = showAddRole ? (
    <form
      onSubmit={handleCreateRole}
      className="bg-white border border-slate-200 rounded-xl p-6 space-y-4"
    >
      <div className="flex items-center justify-between gap-4">
        <h3 className="text-base font-semibold text-slate-900">Add Role Manually</h3>
        <button
          type="button"
          onClick={() => setShowAddRole(false)}
          className="text-xs text-slate-500 hover:text-slate-900"
        >
          Cancel
        </button>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1">Role Title</label>
          <input
            type="text"
            required
            value={roleForm.title}
            onChange={(e) => setRoleForm({ ...roleForm, title: e.target.value })}
            placeholder="e.g., Product Manager"
            className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600 focus:bg-white"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1">Organization</label>
          <input
            type="text"
            required
            value={roleForm.organization}
            onChange={(e) => setRoleForm({ ...roleForm, organization: e.target.value })}
            placeholder="e.g., Acme Corp"
            className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600 focus:bg-white"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1">Domain (optional)</label>
          <input
            type="text"
            value={roleForm.domain}
            onChange={(e) => setRoleForm({ ...roleForm, domain: e.target.value })}
            placeholder="e.g., Fintech / Developer Tools"
            className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600 focus:bg-white"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1">Start Date</label>
          <input
            type="text"
            value={roleForm.start}
            onChange={(e) => setRoleForm({ ...roleForm, start: e.target.value })}
            placeholder="e.g., 2022-04"
            className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600 focus:bg-white"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1">End Date</label>
          <input
            type="text"
            value={roleForm.end}
            onChange={(e) => setRoleForm({ ...roleForm, end: e.target.value })}
            placeholder="Present"
            className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600 focus:bg-white"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1">Role Summary (optional)</label>
          <input
            type="text"
            value={roleForm.summary}
            onChange={(e) => setRoleForm({ ...roleForm, summary: e.target.value })}
            placeholder="Core scope of the role..."
            className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600 focus:bg-white"
          />
        </div>
      </div>
      <div className="flex justify-end gap-2">
        <button
          type="submit"
          disabled={savingRole || !roleForm.title.trim() || !roleForm.organization.trim()}
          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-blue-700 rounded-lg hover:bg-blue-800 disabled:opacity-50"
        >
          <Plus className="w-3.5 h-3.5" />
          {savingRole ? 'Saving Role…' : 'Save Role'}
        </button>
      </div>
    </form>
  ) : null;

  if (career.roles.length === 0) {
    return (
      <div className="space-y-4">
        <div className="bg-white border border-slate-200 rounded-xl p-10 text-center space-y-5">
          <div className="space-y-2">
            <h3 className="text-lg font-semibold text-slate-900">
              Start Your Career Graph from Scratch
            </h3>
            <p className="text-sm text-slate-600 max-w-lg mx-auto">
              Your graph is currently empty. Write or paste a new career story to map your roles automatically, add your first role node manually, or log a single win.
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-3">
            <button
              onClick={onOpenNewStory}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-medium text-white bg-blue-700 rounded-lg hover:bg-blue-800 whitespace-nowrap"
            >
              <FileText className="w-3.5 h-3.5" />
              Write / Paste New Career Story
            </button>
            <button
              onClick={() => setShowAddRole(true)}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-medium text-slate-800 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              Add First Role Manually
            </button>
            <button
              onClick={onOpenQuickWin}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-medium text-slate-700 bg-slate-100 rounded-lg hover:bg-slate-200 whitespace-nowrap"
            >
              Log a Win in Quick Win
            </button>
          </div>
        </div>
        {addRoleFormCard}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600">
          <span className="font-medium text-slate-900">Graph Topology</span>
          <span aria-hidden="true">·</span>
          <span className="tabular-nums">{career.roles.length} Roles</span>
          <span aria-hidden="true">·</span>
          <span className="tabular-nums">{career.accomplishments.length} XYZ Accomplishments</span>
          <span aria-hidden="true">·</span>
          <span className="tabular-nums">{layout.skillNodes.length} Active Skills</span>
          {(selected || highlightedAccId) && (
            <>
              <span aria-hidden="true">·</span>
              <button
                onClick={() => {
                  setSelected(null);
                  onClearHighlight?.();
                }}
                className="text-blue-700 hover:underline font-medium"
              >
                Clear highlight
              </button>
            </>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => setShowAddRole((v) => !v)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 whitespace-nowrap shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            Add Role
          </button>
          {activeJob && (
            <button
              onClick={() => setShowJobOverlay((v) => !v)}
              className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
                showJobOverlay
                  ? 'bg-blue-700 text-white border-blue-700'
                  : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
              }`}
            >
              {showJobOverlay ? `Showing Job Handshake: ${activeJob.organization}` : 'Overlay Job Graph'}
            </button>
          )}
        </div>
      </div>

      {addRoleFormCard}

      {/* Layered SVG Canvas */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
        <svg
          width={layout.svgWidth}
          height={layout.svgHeight}
          viewBox={`0 0 ${layout.svgWidth} ${layout.svgHeight}`}
          className="block select-none"
          role="img"
          aria-label="Layered Career and Job Graph"
        >
          {/* Column Headers */}
          <text x={layout.col1X} y={24} className="fill-slate-500 text-[11px] font-semibold tracking-wide">
            ROLES
          </text>
          <text x={layout.col2X} y={24} className="fill-slate-500 text-[11px] font-semibold tracking-wide">
            ACCOMPLISHMENTS (XYZ)
          </text>
          <text x={layout.col3X} y={24} className="fill-slate-500 text-[11px] font-semibold tracking-wide">
            SHARED SKILLS
          </text>
          {overlayActive && (
            <text x={layout.col4X} y={24} className="fill-blue-700 text-[11px] font-semibold tracking-wide">
              JOB REQUIREMENTS ({activeJob?.organization})
            </text>
          )}

          {/* Edges: Role -> Accomplishment */}
          {layout.accNodes.map((accNode) => {
            const roleNode = layout.roleNodes.find((r) => r.role.id === accNode.acc.roleId);
            if (!roleNode) return null;
            const isHighlighted =
              !highlightedSet.active ||
              (highlightedSet.roles.has(roleNode.role.id) && highlightedSet.accs.has(accNode.acc.id));
            return (
              <path
                key={`e-ra-${accNode.acc.id}`}
                d={bezierPath(
                  roleNode.x + layout.col1W,
                  roleNode.y + roleNode.h / 2,
                  accNode.x,
                  accNode.y + accNode.h / 2
                )}
                fill="none"
                stroke={isHighlighted ? '#94a3b8' : '#e2e8f0'}
                strokeWidth={isHighlighted && highlightedSet.active ? 2 : 1.25}
                opacity={isHighlighted ? 0.9 : 0.35}
              />
            );
          })}

          {/* Edges: Accomplishment -> Skill */}
          {layout.accNodes.map((accNode) =>
            accNode.acc.skills.map((skillLink) => {
              const skillNode = layout.skillById.get(skillLink.skillId);
              if (!skillNode) return null;
              const isHighlighted =
                !highlightedSet.active ||
                (highlightedSet.accs.has(accNode.acc.id) && highlightedSet.skills.has(skillLink.skillId));
              const isJobSkill = overlayActive && reqSkillSet.has(skillLink.skillId);
              const stroke = isHighlighted
                ? isJobSkill
                  ? '#1d4ed8'
                  : '#64748b'
                : '#e2e8f0';
              return (
                <path
                  key={`e-as-${accNode.acc.id}-${skillLink.skillId}`}
                  d={bezierPath(
                    accNode.x + layout.col2W,
                    accNode.y + accNode.h / 2,
                    skillNode.x,
                    skillNode.y + skillNode.h / 2
                  )}
                  fill="none"
                  stroke={stroke}
                  strokeWidth={skillLink.weight === 2 ? 2 : 1.2}
                  strokeDasharray={skillLink.weight === 1 ? '4 3' : undefined}
                  opacity={isHighlighted ? (isJobSkill ? 0.95 : 0.75) : 0.25}
                />
              );
            })
          )}

          {/* Edges: Skill <- Job Requirement */}
          {overlayActive &&
            layout.reqNodes.map((reqNode) => {
              const skillNode = layout.skillById.get(reqNode.req.skillId);
              if (!skillNode) return null;
              const isGap = gapSkillSet.has(reqNode.req.skillId);
              const isHighlighted =
                !highlightedSet.active ||
                highlightedSet.skills.has(reqNode.req.skillId) ||
                highlightedSet.reqs.has(reqNode.req.skillId);
              return (
                <path
                  key={`e-sr-${reqNode.req.skillId}`}
                  d={bezierPath(
                    skillNode.x + layout.col3W,
                    skillNode.y + skillNode.h / 2,
                    reqNode.x,
                    reqNode.y + reqNode.h / 2
                  )}
                  fill="none"
                  stroke={isGap ? '#b91c1c' : '#15803d'}
                  strokeWidth={reqNode.req.priority === 'required' ? 2 : 1.3}
                  strokeDasharray={isGap ? '5 4' : undefined}
                  opacity={isHighlighted ? 0.9 : 0.25}
                />
              );
            })}

          {/* Column 1: Role Nodes */}
          {layout.roleNodes.map(({ role, x, y, h }) => {
            const isSelected = selected?.type === 'role' && selected.role.id === role.id;
            const dim = highlightedSet.active && !highlightedSet.roles.has(role.id);
            return (
              <g
                key={role.id}
                onClick={() => setSelected({ type: 'role', role })}
                className="cursor-pointer"
                opacity={dim ? 0.35 : 1}
              >
                <rect
                  x={x}
                  y={y}
                  width={layout.col1W}
                  height={h}
                  rx={8}
                  fill={isSelected ? '#eff6ff' : '#ffffff'}
                  stroke={isSelected ? '#1d4ed8' : '#cbd5e1'}
                  strokeWidth={isSelected ? 2 : 1}
                />
                <text x={x + 12} y={y + 22} className="fill-slate-900 text-[12px] font-semibold">
                  {role.title.length > 26 ? role.title.slice(0, 25) + '…' : role.title}
                </text>
                <text x={x + 12} y={y + 39} className="fill-slate-600 text-[11px]">
                  {role.organization.length > 28
                    ? role.organization.slice(0, 27) + '…'
                    : role.organization}
                </text>
                <text x={x + 12} y={y + 55} className="fill-slate-400 text-[10px] font-mono">
                  {role.start} – {role.end}
                </text>
              </g>
            );
          })}

          {/* Column 2: Accomplishment Nodes */}
          {layout.accNodes.map(({ acc, x, y, h }) => {
            const isSelected =
              (selected?.type === 'acc' && selected.acc.id === acc.id) ||
              highlightedAccId === acc.id;
            const dim = highlightedSet.active && !highlightedSet.accs.has(acc.id);
            const hasMissing = acc.missingMetrics.length > 0 && !acc.outcome;
            return (
              <g
                key={acc.id}
                onClick={() => {
                  setEditingAcc(null);
                  setSelected({ type: 'acc', acc });
                }}
                className="cursor-pointer"
                opacity={dim ? 0.3 : 1}
              >
                <rect
                  x={x}
                  y={y}
                  width={layout.col2W}
                  height={h}
                  rx={8}
                  fill={isSelected ? '#eff6ff' : '#f8fafc'}
                  stroke={isSelected ? '#1d4ed8' : hasMissing ? '#d97706' : '#cbd5e1'}
                  strokeWidth={isSelected ? 2 : 1}
                />
                <text x={x + 12} y={y + 20} className="fill-slate-900 text-[11.5px] font-medium">
                  {acc.what.length > 34 ? acc.what.slice(0, 33) + '…' : acc.what}
                </text>
                <text x={x + 12} y={y + 37} className="fill-slate-500 text-[10.5px]">
                  {acc.outcome
                    ? acc.outcome.length > 36
                      ? acc.outcome.slice(0, 35) + '…'
                      : acc.outcome
                    : 'No outcome metric yet'}
                </text>
                <text x={x + 12} y={y + 50} className="fill-slate-400 text-[9.5px] font-mono">
                  {acc.ownershipVerb} · {acc.skills.length} skills
                </text>
              </g>
            );
          })}

          {/* Column 3: Shared Skill Nodes */}
          {layout.skillNodes.map(({ skillId, name, x, y, h }) => {
            const isSelected = selected?.type === 'skill' && selected.skillId === skillId;
            const dim = highlightedSet.active && !highlightedSet.skills.has(skillId);
            const isRequired = overlayActive && reqSkillSet.has(skillId);
            const isGap = overlayActive && gapSkillSet.has(skillId);

            let fill = '#ffffff';
            let stroke = '#cbd5e1';
            if (isSelected) {
              fill = '#eff6ff';
              stroke = '#1d4ed8';
            } else if (isGap) {
              fill = '#fef2f2';
              stroke = '#b91c1c';
            } else if (isRequired) {
              fill = '#f0fdf4';
              stroke = '#15803d';
            }

            return (
              <g
                key={skillId}
                onClick={() => setSelected({ type: 'skill', skillId })}
                className="cursor-pointer"
                opacity={dim ? 0.3 : 1}
              >
                <rect
                  x={x}
                  y={y}
                  width={layout.col3W}
                  height={h}
                  rx={6}
                  fill={fill}
                  stroke={stroke}
                  strokeWidth={isSelected || isGap ? 1.75 : 1}
                />
                <text x={x + 10} y={y + 23} className="fill-slate-900 text-[11.5px] font-medium">
                  {name.length > 26 ? name.slice(0, 25) + '…' : name}
                </text>
                {isGap && (
                  <text x={x + layout.col3W - 32} y={y + 23} className="fill-red-700 text-[10px] font-semibold">
                    GAP
                  </text>
                )}
              </g>
            );
          })}

          {/* Column 4: Job Requirement Nodes */}
          {overlayActive &&
            layout.reqNodes.map(({ req, x, y, h }) => {
              const isSelected = selected?.type === 'req' && selected.req.skillId === req.skillId;
              const dim = highlightedSet.active && !highlightedSet.reqs.has(req.skillId);
              const isGap = gapSkillSet.has(req.skillId);

              return (
                <g
                  key={req.skillId}
                  onClick={() => setSelected({ type: 'req', req })}
                  className="cursor-pointer"
                  opacity={dim ? 0.3 : 1}
                >
                  <rect
                    x={x}
                    y={y}
                    width={layout.col4W}
                    height={h}
                    rx={6}
                    fill={isSelected ? '#eff6ff' : isGap ? '#fef2f2' : '#ffffff'}
                    stroke={isSelected ? '#1d4ed8' : isGap ? '#b91c1c' : '#15803d'}
                    strokeWidth={isSelected ? 2 : 1}
                  />
                  <text x={x + 10} y={y + 18} className="fill-slate-900 text-[11px] font-medium">
                    {req.jobPhrase.length > 31
                      ? req.jobPhrase.slice(0, 30) + '…'
                      : req.jobPhrase}
                  </text>
                  <text
                    x={x + 10}
                    y={y + 34}
                    className={`text-[10px] font-mono ${
                      isGap ? 'fill-red-700' : 'fill-emerald-700'
                    }`}
                  >
                    {req.priority.toUpperCase()} · {isGap ? 'NO PROOF' : 'PROVEN'}
                  </text>
                </g>
              );
            })}
        </svg>
      </div>

      {/* Node Inspector Panel */}
      {selected && (
        <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          {selected.type === 'role' && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <div>
                  <h3 className="text-base font-semibold text-slate-900">{selected.role.title}</h3>
                  <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
                    {selected.role.organization}
                    {selected.role.clientOrganization
                      ? ` · Client: ${selected.role.clientOrganization}`
                      : ''}
                    {selected.role.domain ? ` · ${selected.role.domain}` : ''}
                    {` · ${selected.role.start} – ${selected.role.end}`}
                  </p>
                </div>
              </div>
              {selected.role.summary && (
                <p className="text-sm text-slate-700 leading-relaxed">{selected.role.summary}</p>
              )}
              <div className="pt-2 border-t border-slate-100 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs font-medium text-slate-500">
                    Connected Accomplishments ({career.accomplishments.filter((a) => a.roleId === selected.role.id).length})
                  </p>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() =>
                        setAddingAccForRoleId(
                          addingAccForRoleId === selected.role.id ? null : selected.role.id
                        )
                      }
                      className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50"
                    >
                      <Plus className="w-3 h-3" />
                      {addingAccForRoleId === selected.role.id ? 'Cancel' : 'Add XYZ Manually'}
                    </button>
                    <button
                      onClick={onOpenQuickWin}
                      className="px-2.5 py-1 text-xs font-medium text-blue-700 bg-blue-50 rounded-lg hover:bg-blue-100"
                    >
                      Log Win with AI
                    </button>
                  </div>
                </div>

                {addingAccForRoleId === selected.role.id && (
                  <form
                    onSubmit={(e) => handleCreateAccomplishment(e, selected.role.id)}
                    className="p-4 bg-slate-50 border border-slate-200 rounded-lg space-y-3"
                  >
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-medium text-slate-700 mb-1">
                          Ownership
                        </label>
                        <select
                          value={accForm.ownershipVerb}
                          onChange={(e) =>
                            setAccForm({
                              ...accForm,
                              ownershipVerb: e.target.value as OwnershipVerb,
                            })
                          }
                          className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg"
                        >
                          <option value="led">Led</option>
                          <option value="owned">Owned</option>
                          <option value="contributed">Contributed</option>
                          <option value="supported">Supported</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-slate-700 mb-1">
                          Primary Canonical Skill
                        </label>
                        <select
                          value={accForm.skillId}
                          onChange={(e) => setAccForm({ ...accForm, skillId: e.target.value })}
                          className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg"
                        >
                          {CANONICAL_SKILLS.map((s) => (
                            <option key={s.id} value={s.id}>
                              {s.name}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">
                        What you did (X)
                      </label>
                      <input
                        type="text"
                        required
                        value={accForm.what}
                        onChange={(e) => setAccForm({ ...accForm, what: e.target.value })}
                        placeholder="e.g., Built automated billing reconciliation service"
                        className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg"
                      />
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-medium text-slate-700 mb-1">
                          How you did it (Z)
                        </label>
                        <input
                          type="text"
                          value={accForm.how}
                          onChange={(e) => setAccForm({ ...accForm, how: e.target.value })}
                          placeholder="e.g., Using Go, Postgres, and daily ledger checks"
                          className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-slate-700 mb-1">
                          Outcome / Metric (Y)
                        </label>
                        <input
                          type="text"
                          value={accForm.outcome}
                          onChange={(e) => setAccForm({ ...accForm, outcome: e.target.value })}
                          placeholder="e.g., Cut close cycle from 5 days to 6 hours"
                          className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg"
                        />
                      </div>
                    </div>
                    <div className="flex justify-end">
                      <button
                        type="submit"
                        disabled={savingAcc || !accForm.what.trim()}
                        className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-blue-700 rounded-lg hover:bg-blue-800 disabled:opacity-50"
                      >
                        <Check className="w-3.5 h-3.5" />
                        {savingAcc ? 'Saving…' : 'Add Accomplishment'}
                      </button>
                    </div>
                  </form>
                )}

                <div className="space-y-2">
                  {career.accomplishments
                    .filter((a) => a.roleId === selected.role.id)
                    .map((acc) => (
                      <button
                        key={acc.id}
                        onClick={() => setSelected({ type: 'acc', acc })}
                        className="w-full text-left p-3 rounded-lg border border-slate-200 hover:border-blue-300 hover:bg-slate-50 transition-colors"
                      >
                        <p className="text-sm font-medium text-slate-900">{acc.what}</p>
                        {acc.outcome && (
                          <p className="text-xs text-emerald-700 mt-1">Outcome: {acc.outcome}</p>
                        )}
                      </button>
                    ))}
                </div>
              </div>
            </div>
          )}

          {selected.type === 'acc' && (
            <div className="space-y-4">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="text-xs text-slate-500 tabular-nums">
                    Accomplishment Node · Ownership: <span className="font-medium text-slate-900">{selected.acc.ownershipVerb}</span>
                    {selected.acc.tools.length > 0 ? ` · Tools: ${selected.acc.tools.join(', ')}` : ''}
                  </p>
                  <h3 className="text-base font-semibold text-slate-900 mt-1">XYZ Breakdown</h3>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    onClick={() =>
                      setEditingAcc(
                        editingAcc?.id === selected.acc.id ? null : { ...selected.acc }
                      )
                    }
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                    {editingAcc?.id === selected.acc.id ? 'Cancel' : 'Edit XYZ'}
                  </button>
                  <button
                    onClick={() => {
                      onDeleteAccomplishment(selected.acc.id);
                      setSelected(null);
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-red-700 bg-white border border-slate-200 rounded-lg hover:bg-red-50"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Delete
                  </button>
                </div>
              </div>

              {editingAcc && editingAcc.id === selected.acc.id ? (
                <div className="space-y-3 bg-slate-50 p-4 rounded-lg border border-slate-200">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      What you did
                    </label>
                    <textarea
                      rows={2}
                      value={editingAcc.what}
                      onChange={(e) => setEditingAcc({ ...editingAcc, what: e.target.value })}
                      className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      How you did it (methods, tools, collaborators)
                    </label>
                    <textarea
                      rows={2}
                      value={editingAcc.how}
                      onChange={(e) => setEditingAcc({ ...editingAcc, how: e.target.value })}
                      className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      What changed (measurable outcome — leave blank if none)
                    </label>
                    <input
                      type="text"
                      value={editingAcc.outcome}
                      onChange={(e) => setEditingAcc({ ...editingAcc, outcome: e.target.value })}
                      className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                    />
                  </div>
                  <div className="flex justify-end">
                    <button
                      onClick={() => {
                        const updated = {
                          ...editingAcc,
                          missingMetrics: editingAcc.outcome.trim() ? [] : editingAcc.missingMetrics,
                        };
                        onUpdateAccomplishment(updated);
                        setSelected({ type: 'acc', acc: updated });
                        setEditingAcc(null);
                      }}
                      className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-blue-700 rounded-lg hover:bg-blue-800"
                    >
                      <Check className="w-3.5 h-3.5" />
                      Save Changes
                    </button>
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div className="p-3 bg-slate-50 rounded-lg border border-slate-200">
                    <p className="text-xs font-medium text-slate-500">What (X)</p>
                    <p className="text-sm text-slate-900 mt-1">{selected.acc.what}</p>
                  </div>
                  <div className="p-3 bg-slate-50 rounded-lg border border-slate-200">
                    <p className="text-xs font-medium text-slate-500">How (Z)</p>
                    <p className="text-sm text-slate-900 mt-1">{selected.acc.how || 'Not specified'}</p>
                  </div>
                  <div className="p-3 bg-slate-50 rounded-lg border border-slate-200">
                    <p className="text-xs font-medium text-slate-500">Outcome (Y)</p>
                    {selected.acc.outcome ? (
                      <p className="text-sm text-emerald-800 mt-1">{selected.acc.outcome}</p>
                    ) : (
                      <p className="text-sm text-amber-800 mt-1">
                        Missing metric — click Edit XYZ to add a concrete result if known.
                      </p>
                    )}
                  </div>
                </div>
              )}

              <div className="pt-2 border-t border-slate-100">
                <p className="text-xs font-medium text-slate-500 mb-2">Skill Proof Links</p>
                <div className="space-y-1.5">
                  {selected.acc.skills.map((s) => (
                    <div
                      key={s.skillId}
                      className="flex flex-wrap items-baseline gap-2 text-xs text-slate-700"
                    >
                      <button
                        onClick={() => setSelected({ type: 'skill', skillId: s.skillId })}
                        className="font-semibold text-blue-700 hover:underline"
                      >
                        {SKILL_BY_ID[s.skillId]?.name ?? s.skillId}
                      </button>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono text-slate-500">
                        {s.weight === 2 ? 'Direct Proof (2x)' : 'Supporting (1x)'}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{s.reason}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {(selected.type === 'skill' || selected.type === 'req') && (() => {
            const skillId = selected.type === 'skill' ? selected.skillId : selected.req.skillId;
            const skill = SKILL_BY_ID[skillId];
            const matchingAccs = career.accomplishments.filter((a) =>
              a.skills.some((s) => s.skillId === skillId)
            );
            const jobReq = activeJob?.requirements.find((r) => r.skillId === skillId);
            const isGap = Boolean(jobReq && matchingAccs.length === 0);

            return (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <p className="text-xs text-slate-500">
                      Canonical Skill · {skill?.category ?? 'Skill'}
                      {jobReq ? ` · Job ${jobReq.priority}: "${jobReq.jobPhrase}"` : ''}
                    </p>
                    <h3 className="text-base font-semibold text-slate-900 mt-0.5">
                      {skill?.name ?? skillId}
                    </h3>
                  </div>
                  {isGap && jobReq && (
                    <button
                      onClick={() => onLaunchGapInterview(jobReq)}
                      className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-blue-700 rounded-lg hover:bg-blue-800 whitespace-nowrap"
                    >
                      <HelpCircle className="w-3.5 h-3.5" />
                      Fill Gap via Interview
                    </button>
                  )}
                </div>

                {matchingAccs.length === 0 ? (
                  <p className="text-sm text-red-700 bg-red-50 border border-red-200 rounded-lg p-3">
                    No accomplishments in your Career Graph currently prove this requirement. Use the Gap Interview to recall relevant experience honestly.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {matchingAccs.map((acc) => {
                      const role = career.roles.find((r) => r.id === acc.roleId);
                      const edge = acc.skills.find((s) => s.skillId === skillId);
                      return (
                        <button
                          key={acc.id}
                          onClick={() => setSelected({ type: 'acc', acc })}
                          className="w-full text-left p-3 rounded-lg border border-slate-200 hover:border-blue-300 hover:bg-slate-50 transition-colors"
                        >
                          <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
                            <span>
                              {role?.title} @ {role?.organization}
                            </span>
                            <span className="font-mono">
                              {edge?.weight === 2 ? 'Direct 2x' : 'Supporting 1x'}
                            </span>
                          </div>
                          <p className="text-sm font-medium text-slate-900 mt-1">{acc.what}</p>
                          {edge?.reason && (
                            <p className="text-xs text-slate-600 mt-1 flex items-center gap-1">
                              <ArrowRight className="w-3 h-3 shrink-0" />
                              {edge.reason}
                            </p>
                          )}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })()}
        </div>
      )}
    </div>
  );
}
