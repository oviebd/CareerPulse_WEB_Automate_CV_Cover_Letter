import type { ComponentType } from 'react';
import {
  Award,
  BookOpen,
  BriefcaseBusiness,
  Camera,
  FileBadge2,
  FlaskConical,
  GraduationCap,
  HeartHandshake,
  IdCard,
  Languages,
  Layers,
  Lightbulb,
  MapPin,
  Tag,
  UserRound,
  Users,
  Wrench,
} from 'lucide-react';
import type { CVFormTab } from '@/components/cv/CVFormFields';
import type { CVSectionVisibilityKey } from '@/types';

export interface SectionItem {
  id: CVFormTab;
  label: string;
  icon: ComponentType<{ className?: string }>;
  visibilityKey?: CVSectionVisibilityKey;
}

export const SECTION_ITEMS: SectionItem[] = [
  { id: 'photo', label: 'Photo', icon: Camera, visibilityKey: 'photo' },
  { id: 'header', label: 'Contact details', icon: IdCard },
  { id: 'address', label: 'Address', icon: MapPin, visibilityKey: 'address' },
  { id: 'summary', label: 'Summary', icon: UserRound, visibilityKey: 'summary' },
  { id: 'experience', label: 'Experience', icon: BriefcaseBusiness, visibilityKey: 'experience' },
  { id: 'education', label: 'Education', icon: GraduationCap, visibilityKey: 'education' },
  { id: 'skills', label: 'Skills', icon: Wrench, visibilityKey: 'skills' },
  { id: 'projects', label: 'Projects', icon: Lightbulb, visibilityKey: 'projects' },
  { id: 'publications', label: 'Publications', icon: BookOpen, visibilityKey: 'publications' },
  { id: 'research', label: 'Research', icon: FlaskConical, visibilityKey: 'research' },
  { id: 'languages', label: 'Languages', icon: Languages, visibilityKey: 'languages' },
  {
    id: 'certifications',
    label: 'Certifications',
    icon: FileBadge2,
    visibilityKey: 'certifications',
  },
  { id: 'references', label: 'References', icon: Users, visibilityKey: 'referrals' },
  { id: 'awards', label: 'Awards', icon: Award, visibilityKey: 'awards' },
  { id: 'volunteer', label: 'Volunteering', icon: HeartHandshake, visibilityKey: 'volunteer' },
  { id: 'interests', label: 'Interests', icon: Tag, visibilityKey: 'interests' },
  { id: 'custom', label: 'Custom sections', icon: Layers, visibilityKey: 'custom' },
];

export const CORE_SECTION_IDS: CVFormTab[] = [
  'photo',
  'header',
  'address',
  'summary',
  'experience',
  'education',
  'skills',
  'projects',
];

export const OPTIONAL_SECTION_IDS: CVFormTab[] = [
  'publications',
  'research',
  'languages',
  'certifications',
  'references',
  'awards',
  'volunteer',
  'interests',
  'custom',
];

export const SECTION_BY_ID = new Map(SECTION_ITEMS.map((i) => [i.id, i]));
