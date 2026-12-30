// PROTOTYPE - NOT FOR PRODUCTION
import { BUTTON_LOOK } from './buttonLook.ts';
import { useState } from 'react';
import { createPortal } from 'react-dom';
import { buffText, getSectorLeadBuff, SECTORS, type SectorId } from '../../config/sectorBuffs.ts';
import { RARITIES } from '../../config/staff.ts';
import { leadOf, staffConfig, strengthOf, useStaffStore, type StaffMember } from '../../store/staffStore.ts';
import { InlineIcon } from './GameIcon.tsx';
import { plural, STAFF_ROLE } from './labels.ts';
import { StaffPhoto } from './StaffPhoto.tsx';
import { Modal } from './Modal.tsx';
import { PILL_SIZE } from './Pills.tsx';

const BUTTON = 'h-11 min-h-0 min-w-18 shrink-0 rounded-lg px-3 text-xs font-bold whitespace-nowrap';

/** Foto compacta com as estrelas. */
export function Portrait({ member }: { member: StaffMember }) {
  const { rarity } = staffConfig(member.id);
  const { color } = RARITIES[rarity];
  return (
    <span className="relative grid h-11 w-10 shrink-0 place-items-center overflow-hidden rounded-lg pb-3" style={{ background: `linear-gradient(${color}44, ${color}aa)` }}>
      <StaffPhoto id={member.id} className="absolute bottom-3.5 size-8 text-2xl" />
      <span role="img" aria-label={plural(member.stars, 'estrela', 'estrelas')} className="absolute inset-x-0 bottom-0 bg-amber-400 text-center text-[10px] leading-3.5 font-extrabold text-slate-950">{member.stars}★</span>
    </span>
  );
}

/** O bônus do funcionário neste setor. */
function Buff({ sector, member }: { sector: SectorId; member: StaffMember }) {
  return (
    <span className={`justify-self-start rounded-full bg-emerald-100 text-emerald-800 ${PILL_SIZE}`}>
      {SECTORS[sector].effect === 'less' ? <InlineIcon name="time" /> : '▲ '}{buffText(sector, getSectorLeadBuff(sector, member))}
    </span>
  );
}

/** Quem pode comandar: livres ou chefes de outro setor, do maior bônus para o menor. Com `current`, mostra antes o chefe de agora. */
export function LeadChoices({ sector, current, onChosen }: { sector: SectorId; current?: boolean; onChosen: () => void }) {
  const { members, assignLead } = useStaffStore();
  const [error, setError] = useState<string | null>(null);
  const lead = leadOf(sector, members);
  const buff = (m: StaffMember) => getSectorLeadBuff(sector, m);
  // No empate, primeiro quem não deixa outro setor vazio e, depois, o mais fraco: os fortes rendem mais na rua.
  const candidates = Object.values(members)
    .filter((m) => m.owned && (m.status === 'idle' || (m.status === 'assigned_lead' && m.id !== lead?.id)))
    .sort((a, b) => buff(b) - buff(a) || Number(a.status !== 'idle') - Number(b.status !== 'idle') || strengthOf(a) - strengthOf(b));
  const choose = (id: string) => {
    const result = assignLead(sector, id);
    if (result.ok) onChosen();
    else setError(result.reason);
  };
  return (
    <>
      {current && lead && <RemoveLead sector={sector} lead={lead} className="mb-2" />}
      <p role="status" className={`m-0 mb-2 text-left text-xs leading-4 ${error ? 'text-red-700' : 'text-slate-600'}`}>
        {error ?? `${SECTORS[sector].about}. Quem comanda um setor não sai em patrulhas, chamados nem operações.`}
      </p>
      {candidates.length === 0 && <p className="m-0 rounded-xl bg-white p-2.5 text-left text-xs text-slate-600">Ninguém livre agora. Quem está em tarefa, treino ou descanso aparece aqui quando terminar.</p>}
      <ul className="m-0 grid list-none grid-cols-1 gap-2 p-0">
        {candidates.map((m) => {
          const { name, role, rarity } = staffConfig(m.id);
          return (
            <li key={m.id} className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white p-2.5 text-slate-900 shadow-sm">
              <Portrait member={m} />
              <div className="grid min-w-0 flex-1 gap-0.5">
                <strong className="truncate text-sm leading-5 font-bold">{name}</strong>
                <span className="truncate text-[11px] leading-4 text-slate-600">{RARITIES[rarity].name}, {STAFF_ROLE[role]}</span>
                <Buff sector={sector} member={m} />
                {m.assignedSectorId && <span className="text-[11px] leading-4 font-semibold text-amber-800"><InlineIcon name="warning" />Deixa sem chefe: {SECTORS[m.assignedSectorId].name}</span>}
              </div>
              <button data-tutorial-id="lead-choose" className={`${BUTTON} bg-emerald-700 text-white shadow-[0_2px_0_#064e3b]`} aria-label={`Alocar ${name}`} onClick={() => choose(m.id)}>Alocar</button>
            </li>
          );
        })}
      </ul>
    </>
  );
}

function RemoveLead({ sector, lead, className = '', onRemoved }: { sector: SectorId; lead: StaffMember; className?: string; onRemoved?: () => void }) {
  const removeLead = useStaffStore((s) => s.removeLead);
  return (
    <button className={`h-11 w-full text-sm font-bold ${BUTTON_LOOK.softRed} ${className}`} onClick={() => { removeLead(sector); onRemoved?.(); }}>
      Remover {staffConfig(lead.id).name}
    </button>
  );
}

/** A escolha em uma folha própria, para painéis sem aba de chefe. */
function LeadPicker({ sector, onClose }: { sector: SectorId; onClose: () => void }) {
  const lead = useStaffStore((s) => leadOf(sector, s.members));
  const { name, icon } = SECTORS[sector];
  return (
    <Modal sheet="tall" icon={icon} title="CHEFE DO SETOR" detail={name} onClose={onClose} footer={lead && <RemoveLead sector={sector} lead={lead} onRemoved={onClose} />}>
      <LeadChoices sector={sector} onChosen={onClose} />
    </Modal>
  );
}

/** Lugar do chefe no topo do painel de um setor: quem comanda e o bônus dele, ou o convite para alocar alguém. */
export function LeadSlot({ sector, className = '', onPick }: {
  sector: SectorId; className?: string;
  /** Abre a escolha em outro lugar; sem isto, ela vem em uma folha por cima. */
  onPick?: () => void;
}) {
  const lead = useStaffStore((s) => leadOf(sector, s.members));
  const [open, setOpen] = useState(false);
  const pick = onPick ?? (() => setOpen(true));
  return (
    <section data-tutorial-id="lead" aria-label="Chefe do setor" className={className}>
      {lead ? (
        <div className="flex items-center gap-3 rounded-xl border bg-white p-2.5 text-slate-900 shadow-sm" style={{ borderColor: RARITIES[staffConfig(lead.id).rarity].color }}>
          <Portrait member={lead} />
          <div className="grid min-w-0 flex-1 gap-1">
            <strong className="truncate text-sm leading-5 font-bold">{staffConfig(lead.id).name}</strong>
            <Buff sector={sector} member={lead} />
          </div>
          <button className={`${BUTTON} ${BUTTON_LOOK.gray}`} aria-label="Trocar o chefe do setor" onClick={pick}>Trocar</button>
        </div>
      ) : (
        <div className="flex items-center justify-between gap-3 rounded-xl border border-dashed border-slate-300 bg-white/70 p-2.5 text-slate-900">
          <div className="min-w-0">
            <strong className="block text-sm leading-5 font-bold">Sem chefe alocado</strong>
            <span className="block text-[11px] leading-4 text-slate-600">{SECTORS[sector].about}</span>
          </div>
          <button className={`${BUTTON} bg-emerald-700 text-white shadow-[0_2px_0_#064e3b]`} aria-label="Alocar um chefe do setor" onClick={pick}>+ Alocar</button>
        </div>
      )}
      {/* Fora do painel, para não herdar as cores dele. */}
      {open && createPortal(<LeadPicker sector={sector} onClose={() => setOpen(false)} />, document.body)}
    </section>
  );
}
