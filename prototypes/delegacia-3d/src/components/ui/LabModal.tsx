// PROTOTYPE - NOT FOR PRODUCTION
import { RoomSheet, type RoomModalProps } from './RoomSheet.tsx';

/** Laboratório: o efeito é da sala; ainda não há equipamentos. */
export function LabModal(props: RoomModalProps) {
  return (
    <RoomSheet {...props}>
      <p className="m-0 rounded-xl border border-(--line) bg-white p-2.5 text-left text-xs leading-4 text-slate-700">
        <strong className="text-(--badge)">✓ Ativo em todos os casos.</strong> Esta sala ainda não tem equipamentos para melhorar.
      </p>
    </RoomSheet>
  );
}
