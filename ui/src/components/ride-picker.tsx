/**
 * Picks what carries one Toil project's work (#697, rides.ts), the way the theme picker shows places: a card for each ride, part
 * loaded, in the theme on screen, and under them a row of colours for each of its two parts, which every card wears at once. A press is the choice, there and then: it is a picture, so there is nothing to confirm and
 * nothing is written but this browser's own note. A ride the theme has no picture of is not offered.
 * Procurement was not consulted, and has asked for that to be noted.
 */
import { useState, type CSSProperties } from 'react';
import { Button, Dialog, Heading, Modal, ModalOverlay, Radio, RadioGroup } from 'react-aria-components';
import { assetUrl } from '../moments/assets.ts';
import { COLOURS, PARTS, RIDES, rideLayer, rideName, rideScene, setLook, useLook, type Colour, type Look, type Part, type Ride } from '../rides.ts';
import { RideIcon } from '../live-icons/LiveIcon.tsx';
import { useTheme } from '../theme-context.ts';
import { Vehicle } from './dock.tsx';
import { CheckIcon } from './icons.tsx';
import { PictureChoice } from './picture-choice.tsx';
import './ride-picker.css';

/** The rides a theme has a picture of. */
export const ridesIn = (theme: Parameters<typeof assetUrl>[0]): Ride[] => RIDES.filter((r) => assetUrl(theme, rideScene(r)));

/** Enough on board to show what the bay is for. */
const SAMPLE = 6;

/** A project's ride as a small still scene, part loaded; decoration, so whatever it sits by says the name. */
export function RideScene({ project }: { project: string }) {
  return <Scene look={useLook(project)} />;
}
const Scene = ({ look }: { look: Look }) => (
  <span className="ride-scene" aria-hidden="true" data-ride-scene={look.ride}>
    <Vehicle look={look} crates={SAMPLE} from={null} />
  </span>
);

const nameOf = (c: Colour) => c[0]!.toUpperCase() + c.slice(1);
const PART_NAMES = { paint: 'Main colour', trim: 'Second colour' } as const;

/** One part's colour: the theme's own, then a dot each. The name of the one in use is beside the question, so it is never colour alone. */
function Colours({ project, part, look }: { project: string; part: Part; look: Look }) {
  const now = look[part];
  return (
    <RadioGroup className="ride-colours" aria-label={PART_NAMES[part]} value={now ?? 'own'} onChange={(id) => setLook(project, { [part]: id === 'own' ? undefined : (id as Colour) })} data-ride-colours={part}>
      <span className="ride-colours__label" aria-hidden="true">
        {PART_NAMES[part]} <span className="ride-colours__now">{now ? nameOf(now) : "Theme's own"}</span>
      </span>
      <span className="ride-colours__dots">
        {(['own', ...Object.keys(COLOURS)] as Array<'own' | Colour>).map((c) => (
          <Radio key={c} value={c} className="ride-dot" aria-label={c === 'own' ? "Theme's own" : nameOf(c)} data-colour={c} style={c === 'own' ? undefined : ({ '--dot': COLOURS[c] } as CSSProperties)}>
            {({ isSelected }) => <span className="ride-dot__fill">{isSelected && <CheckIcon size={14} />}</span>}
          </Radio>
        ))}
      </span>
    </RadioGroup>
  );
}

export function RidePicker({ project, label = `Picture for ${project}`, hideLabel = false }: { project: string; label?: string; /** The question is already on screen above it. */ hideLabel?: boolean }) {
  const theme = useTheme();
  const look = useLook(project);
  // The one just picked sets off, so the press is seen to have done something.
  const [picked, setPicked] = useState<Ride | null>(null);
  const has = ridesIn(theme);
  if (has.length < 2) return null;
  const ride = has.includes(look.ride) ? look.ride : 'own';
  const parts = PARTS.filter((p) => assetUrl(theme, rideLayer(ride, p)));
  return (
    <div className="ride-picker">
      <PictureChoice
        label={label}
        hideLabel={hideLabel}
        value={ride}
        onChange={(id) => {
          setPicked(id as Ride);
          setLook(project, { ride: id as Ride });
        }}
        options={has.map((r) => ({ id: r, label: rideName(r, theme.name), picture: <Scene look={{ ...look, ride: r }} />, attrs: { 'data-ride': r, 'data-sets-off': picked === r && ride === r ? '' : undefined } }))}
      />
      {parts.length > 0 && (
        <div className="ride-picker__colours">
          {parts.map((p) => (
            <Colours key={p} project={project} part={p} look={look} />
          ))}
        </div>
      )}
    </div>
  );
}

/** The same choice over the page it changes, from the project's own card or its Summary. */
export function RideDialog({ project, onClose }: { project: string; onClose: () => void }) {
  return (
    <ModalOverlay isOpen isDismissable onOpenChange={(open) => !open && onClose()} className="palette-overlay" data-backdrop="">
      <Modal className="palette-modal ride-modal">
        <Dialog className="ride-dialog" data-ride-dialog="">
          <Heading slot="title">Picture for {project}</Heading>
          <RidePicker project={project} hideLabel />
          <div className="ride-dialog__foot">
            <Button className="btn btn--primary" onPress={onClose}>
              Done
            </Button>
          </div>
        </Dialog>
      </Modal>
    </ModalOverlay>
  );
}

/** The project's ride in small, for a list of projects; nothing in a theme with no such pictures. */
export const RideMark = ({ project, size = 28 }: { project: string; size?: number }) => <RideIcon look={useLook(project)} size={size} />;

/** The project's ride in small, beside its name on every page, and the way to change it. */
export function RideButton({ project }: { project: string }) {
  const theme = useTheme();
  const look = useLook(project);
  const [was] = useState(look.ride);
  const [open, setOpen] = useState(false);
  if (!assetUrl(theme, 'rides') || ridesIn(theme).length < 2) return null;
  return (
    <>
      <Button className="ride-button" aria-label={`Change the picture for ${project}`} onPress={() => setOpen(true)} data-ride-button={look.ride}>
        <RideIcon look={look} size={36} {...(look.ride === was ? {} : { greet: 0 })} />
      </Button>
      {open && <RideDialog project={project} onClose={() => setOpen(false)} />}
    </>
  );
}
