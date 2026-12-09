import type {
  BaseAction,
  BaseAreaId,
  BaseCatalog,
  BaseError,
  BaseMissionGrant,
  BaseState,
} from '@da-hanh/shared';
const copy = <T>(v: T): T => JSON.parse(JSON.stringify(v)) as T;
export function createBaseState(c: BaseCatalog): BaseState {
  return {
    version: 1,
    contentVersion: c.version,
    revision: 0,
    credits: c.rules.initialCredits,
    materials: c.rules.initialMaterials,
    totalResearch: 0,
    upgrades: [],
    habitats: [
      {
        speciesId: c.starterSpecies,
        active: true,
        comfort: c.rules.initialComfort,
        careActions: 0,
        researched: false,
      },
    ],
    artifacts: [c.starterArtifact],
    displays: [],
    projects: c.projects.map((p) => ({ id: p.id, progress: 0, completed: false, assistant: null })),
    activeProject: null,
    equipment: {},
    decorations: [],
    selectedMission: 'collection',
    settledMissions: [],
    trainingCompletions: 0,
  };
}
/** Pure solo authority. Commands are serialized by the persistence adapter. No wall clock. */
export class BaseSystem {
  private state: BaseState;
  constructor(
    readonly catalog: BaseCatalog,
    initial = createBaseState(catalog),
  ) {
    this.state = copy(initial);
  }
  snapshot(): BaseState {
    return copy(this.state);
  }
  areaUnlocked(id: BaseAreaId): boolean {
    return (
      this.catalog.areas.some((a) => a.id === id && a.initial) ||
      this.catalog.upgrades.some(
        (u) => u.area === id && u.effect === 'area' && this.state.upgrades.includes(u.id),
      )
    );
  }
  get capacity(): number {
    return Math.max(
      this.catalog.rules.initialCapacity,
      ...this.catalog.upgrades
        .filter((u) => u.effect === 'capacity' && this.state.upgrades.includes(u.id))
        .map((u) => u.value),
    );
  }
  command(
    action: BaseAction,
    revision: number,
    owner = true,
    outsideMission = true,
  ): BaseError | null {
    if (!owner) return 'permission';
    if (!outsideMission) return 'locked';
    if (revision !== this.state.revision) return 'stale';
    const s = copy(this.state),
      c = this.catalog,
      r = c.rules;
    const spend = (credits: number, materials = 0): boolean => {
      if (s.credits < credits || s.materials < materials) return false;
      s.credits -= credits;
      s.materials -= materials;
      return true;
    };
    switch (action.type) {
      case 'upgrade': {
        const u = c.upgrades.find((u) => u.id === action.id);
        if (!u) return 'invalid';
        if (s.upgrades.includes(u.id)) return 'owned';
        if (
          s.totalResearch < u.researchRequired ||
          (u.requires && !s.upgrades.includes(u.requires))
        )
          return 'prerequisite';
        if (!spend(u.credits)) return 'funds';
        s.upgrades.push(u.id);
        break;
      }
      case 'activate':
      case 'archive':
      case 'care': {
        const h = s.habitats.find((h) => h.speciesId === action.speciesId);
        if (!h) return 'invalid';
        if (action.type === 'activate') {
          if (h.active) return 'owned';
          if (s.habitats.filter((h) => h.active).length >= this.capacity) return 'capacity';
          h.active = true;
        } else if (action.type === 'archive') {
          if (!h.active) return 'invalid';
          if (
            s.activeProject &&
            (c.projects.find((p) => p.id === s.activeProject)?.speciesId === h.speciesId ||
              s.projects.find((p) => p.id === s.activeProject)?.assistant === h.speciesId)
          )
            return 'busy';
          h.active = false;
        } else {
          if (!h.active) return 'locked';
          if (h.careActions >= r.careActions) return 'exhausted';
          if (h.comfort >= r.maxComfort) return 'comfort';
          h.careActions++;
          h.comfort = Math.min(r.maxComfort, h.comfort + r.careGain);
        }
        break;
      }
      case 'research': {
        const p = c.projects.find((p) => p.id === action.id),
          v = s.projects.find((p) => p.id === action.id);
        if (!p || !v) return 'invalid';
        if (v.completed) return 'owned';
        if (s.activeProject) return 'busy';
        const h = s.habitats.find((h) => h.speciesId === p.speciesId && h.active);
        if (!h) return 'prerequisite';
        if (h.comfort < r.researchComfort) return 'comfort';
        if (
          action.assistant &&
          !s.habitats.some((h) => h.speciesId === action.assistant && h.active)
        )
          return 'prerequisite';
        if (!spend(p.credits)) return 'funds';
        h.comfort -= r.researchCost;
        s.activeProject = p.id;
        v.assistant = action.assistant;
        break;
      }
      case 'craft': {
        const recipe = c.recipes.find((p) => p.id === action.id);
        if (!recipe) return 'invalid';
        if (recipe.projectId && !s.projects.some((p) => p.id === recipe.projectId && p.completed))
          return 'prerequisite';
        if (!spend(recipe.credits, recipe.materials)) return 'funds';
        s.equipment[recipe.output] = (s.equipment[recipe.output] ?? 0) + recipe.quantity;
        break;
      }
      case 'decorate': {
        const socket = c.sockets.find((p) => p.id === action.socketId);
        if (
          !socket ||
          !c.decorations.some((d) => d.id === action.decorationId) ||
          ![0, 1, 2, 3].includes(action.rotation)
        )
          return 'invalid';
        if (!this.areaUnlocked(socket.area)) return 'locked';
        // Each reusable decoration has one placement; moving/replacing is free.
        s.decorations = s.decorations.filter(
          (d) => d.socketId !== socket.id && d.decorationId !== action.decorationId,
        );
        s.decorations.push({
          decorationId: action.decorationId,
          socketId: socket.id,
          rotation: action.rotation,
        });
        break;
      }
      case 'removeDecoration': {
        if (!s.decorations.some((d) => d.socketId === action.socketId)) return 'invalid';
        s.decorations = s.decorations.filter((d) => d.socketId !== action.socketId);
        break;
      }
      case 'display': {
        if (
          !s.artifacts.includes(action.artifactId) ||
          !Number.isInteger(action.slot) ||
          action.slot < 0 ||
          action.slot >= c.rules.displaySlots
        )
          return 'invalid';
        s.displays = s.displays.filter(
          (d) => d.slot !== action.slot && d.artifactId !== action.artifactId,
        );
        s.displays.push({ artifactId: action.artifactId, slot: action.slot });
        break;
      }
      case 'selectMission':
        if (!c.missionIds.includes(action.id)) return 'invalid';
        s.selectedMission = action.id;
        break;
      default:
        return 'invalid';
    }
    s.revision++;
    this.state = s;
    return null;
  }
  /** Fixed active-play tick; research pauses on exit/blur. Reload cannot reset its cost. */
  step(dt: number): boolean {
    if (!Number.isFinite(dt) || dt <= 0 || dt > 0.1) throw new Error('Invalid base timestep');
    const s = this.state,
      p = this.catalog.projects.find((p) => p.id === s.activeProject);
    if (!p) return false;
    const v = s.projects.find((v) => v.id === p.id)!;
    const tools = this.catalog.upgrades
      .filter((u) => u.effect === 'research' && s.upgrades.includes(u.id))
      .reduce((n, u) => n * u.value, 1);
    v.progress = Math.min(
      p.workSeconds,
      v.progress + dt * tools * (v.assistant ? this.catalog.rules.assistantMultiplier : 1),
    );
    if (v.progress >= p.workSeconds) {
      v.completed = true;
      s.activeProject = null;
      s.totalResearch += p.reward;
      s.habitats.find((h) => h.speciesId === p.speciesId)!.researched = true;
    }
    s.revision++;
    return true;
  }
  grant(g: BaseMissionGrant): boolean {
    const s = this.state,
      r = this.catalog.rules;
    if (g.exempt || s.settledMissions.includes(g.missionId)) return false;
    if (![g.credits, g.research].every((v) => Number.isSafeInteger(v) && v >= 0))
      throw new Error('Invalid mission grant');
    s.settledMissions.push(g.missionId);
    s.credits += g.credits;
    s.totalResearch += g.research;
    if (g.extracted) s.materials += r.materialsPerReturn;
    for (const h of s.habitats) {
      if (h.active) h.comfort = Math.max(r.minimumComfort, h.comfort - r.expeditionLoss);
      h.careActions = 0;
    }
    if (g.extracted) {
      for (const speciesId of new Set(g.species)) {
        if (
          !this.catalog.projects.some((p) => p.speciesId === speciesId) ||
          s.habitats.some((h) => h.speciesId === speciesId)
        )
          continue;
        s.habitats.push({
          speciesId,
          active: s.habitats.filter((h) => h.active).length < this.capacity,
          comfort: r.initialComfort,
          careActions: 0,
          researched: false,
        });
      }
      for (const id of g.artifacts) if (!s.artifacts.includes(id)) s.artifacts.push(id);
    }
    s.revision++;
    return true;
  }
  completeTraining(): void {
    if (!this.areaUnlocked('simulation')) return;
    this.state.trainingCompletions++;
    this.state.revision++;
  }
}
