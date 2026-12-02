import { readFileSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { jest } from '@jest/globals';
import { Input } from './input.js';
import { Textarea } from './textarea.js';
import { Checkbox } from './checkbox.js';
import { Select } from './select.js';
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardSection,
  CardTitle,
} from './card.js';
import { Button } from './button.js';
import { LinkButton } from './link-button.js';
import { RadioGroup, RadioGroupItem } from './radio.js';
import { FilePicker } from './file-picker.js';
import { Form } from './form.js';

const FILE_PICKER_COPY = {
  clearLabel: 'Clear selected file',
  promptText: 'Choose a file or drag it here.',
  promptDraggingText: 'Drop file here',
  acceptedFormatsLabel: 'Accepted formats: .png,.jpg',
  maxSizeLabel: 'Max size: 1 MB',
  clearButtonText: 'Clear',
  formatFilesSelected: (count: number) => `${count} files selected`,
};

describe('form-control atoms', () => {
  it('renders default, error, and disabled state classes for Input and Textarea', () => {
    const { rerender } = render(
      <>
        <Input aria-label="Email" value="" onChange={() => {}} />
        <Textarea aria-label="Notes" invalid value="" onChange={() => {}} />
      </>,
    );
    expect(screen.getByLabelText('Email').className).toContain('cl-input--default');
    expect(screen.getByLabelText('Notes').className).toContain('cl-textarea--error');

    rerender(
      <>
        <Input aria-label="Email" invalid value="" onChange={() => {}} />
        <Textarea aria-label="Notes" disabled invalid value="" onChange={() => {}} />
      </>,
    );
    expect(screen.getByLabelText('Email').className).toContain('cl-input--error');
    expect(screen.getByLabelText('Email').getAttribute('aria-invalid')).toBe('true');
    expect(screen.getByLabelText('Notes').className).toContain('cl-textarea--disabled');

    rerender(
      <>
        <Input aria-label="Email" disabled invalid value="" onChange={() => {}} />
        <Textarea aria-label="Notes" value="" onChange={() => {}} />
      </>,
    );
    expect(screen.getByLabelText('Email').className).toContain('cl-input--disabled');
  });

  it('meets the touch-target minimum on Input, Textarea and Checkbox', () => {
    render(
      <>
        <Input aria-label="a" value="" onChange={() => {}} />
        <Textarea aria-label="b" value="" onChange={() => {}} />
        <Checkbox aria-label="c" checked={false} onCheckedChange={() => {}} />
      </>,
    );
    // The CSS itself declares --cl-touch-target on .cl-input/.cl-textarea/.cl-checkbox
    // (packages/design-tokens); here we assert the class that carries it is present.
    expect(screen.getByLabelText('a').className).toContain('cl-input');
    expect(screen.getByLabelText('b').className).toContain('cl-textarea');
    expect(screen.getByLabelText('c').className).toContain('cl-checkbox');
  });

  it('handles Checkbox state classes, indicator rendering, and onCheckedChange toggle', () => {
    const onCheckedChange = jest.fn();
    const { rerender } = render(
      <Checkbox aria-label="Active" checked={false} onCheckedChange={onCheckedChange} />,
    );
    const target = screen.getByRole('checkbox');
    expect(target.className).not.toContain('cl-checkbox--');
    expect(target.querySelector('.cl-checkbox__box')?.className).toContain('cl-checkbox--default');
    expect(target.querySelector('.cl-checkbox__indicator')).toBeNull();
    fireEvent.click(target);
    expect(onCheckedChange).toHaveBeenCalledWith(true);

    rerender(<Checkbox aria-label="Active" checked onCheckedChange={onCheckedChange} />);
    expect(screen.getByRole('checkbox').querySelector('.cl-checkbox__indicator')).not.toBeNull();

    rerender(<Checkbox aria-label="Active" checked={false} disabled onCheckedChange={() => {}} />);
    expect(screen.getByRole('checkbox').querySelector('.cl-checkbox__box')?.className).toContain(
      'cl-checkbox--disabled',
    );
  });

  it('renders Select with options, leading icon, badges, clipped title, and state classes', () => {
    const { container, rerender } = render(
      <Select
        aria-label="Role"
        onValueChange={() => {}}
        options={[
          { value: 'admin', label: 'Admin' },
          { value: 'viewer', label: 'Viewer' },
        ]}
        value="admin"
      />,
    );
    const trigger = container.querySelector('button.cl-select');
    expect(trigger?.className).toContain('cl-select--default');
    expect(within(trigger as HTMLElement).getByText('Admin')).toBeDefined();
    // Only RadixSelect.Value's text and the chevron icon — nothing else.
    expect(trigger?.textContent).toBe('Admin▾');

    rerender(
      <Select
        aria-label="Language"
        icon={<span data-testid="select-icon">*</span>}
        onValueChange={() => {}}
        options={[
          { value: 'en', label: 'English', badge: 'EN' },
          { value: 'es', label: 'Español', badge: 'ES' },
        ]}
        value="en"
      />,
    );
    const icon = screen.getByTestId('select-icon');
    expect(trigger?.contains(icon)).toBe(true);
    expect(within(trigger as HTMLElement).getByText('EN')).toBeDefined();
    const position = icon.compareDocumentPosition(
      within(trigger as HTMLElement).getByText('English'),
    );
    expect(position & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();

    rerender(
      <Select
        aria-label="Slot"
        badgeInTrigger={false}
        onValueChange={() => {}}
        options={[{ value: 'a', label: '19:00 · Cancha', badge: '1/2' }]}
        value="a"
      />,
    );
    expect(within(trigger as HTMLElement).queryByText('1/2')).toBeNull();
    expect(within(trigger as HTMLElement).getByText('19:00 · Cancha')).toBeDefined();

    rerender(
      <Select
        aria-label="Series"
        disabled
        onValueChange={() => {}}
        options={[{ value: 'best-of', label: 'Best of — first side to win the majority' }]}
        value="best-of"
      />,
    );
    expect(trigger?.getAttribute('title')).toBe('Best of — first side to win the majority');
    expect(screen.getByRole('combobox', { name: 'Series' }).className).toContain(
      'cl-select--disabled',
    );

    rerender(<Select aria-label="Role" invalid onValueChange={() => {}} options={[]} value="" />);
    expect(screen.getByRole('combobox', { name: 'Role' }).className).toContain('cl-select--error');
  });

  it('handles Select placeholders and empty-value choice labels', () => {
    const { container, rerender } = render(
      <Select
        aria-label="Group"
        onValueChange={() => {}}
        options={[{ value: 'a', label: 'Group A' }]}
        placeholder="Select…"
        value=""
      />,
    );
    const value = () => container.querySelector('button.cl-select .cl-select__value');
    expect(value()?.textContent).toBe('Select…');
    expect(value()?.className).toContain('cl-select__value--placeholder');
    expect(screen.getByRole('combobox', { name: 'Group' })).toHaveProperty('value', '');

    rerender(
      <Select
        aria-label="Staff"
        onValueChange={() => {}}
        options={[
          { value: '', label: 'No attribution' },
          { value: 'p1', label: 'Referee' },
        ]}
        placeholder="Select…"
        value=""
      />,
    );
    expect(value()?.textContent).toBe('No attribution');
    expect(value()?.className).not.toContain('cl-select__value--placeholder');

    rerender(
      <Select
        aria-label="Segment"
        onValueChange={() => {}}
        options={[
          { value: '', label: '' },
          { value: '1', label: 'First half' },
        ]}
        placeholder="Select…"
        value=""
      />,
    );
    expect(value()?.textContent).toBe('Select…');
    expect(value()?.className).toContain('cl-select__value--placeholder');
  });

  it('renders RadioGroup with roving focus and selected cue', () => {
    const onValueChange = jest.fn();
    render(
      <RadioGroup value="opt1" onValueChange={onValueChange} aria-label="Choices">
        <RadioGroupItem value="opt1" id="r1" aria-label="Option 1" />
        <RadioGroupItem value="opt2" id="r2" aria-label="Option 2" />
        <RadioGroupItem value="opt3" id="r3" disabled aria-label="Option 3" />
      </RadioGroup>,
    );

    const r1 = screen.getByLabelText('Option 1');
    const r2 = screen.getByLabelText('Option 2');
    const r3 = screen.getByLabelText('Option 3');

    expect(r1.className).toContain('cl-radio');
    expect(r1.className).not.toContain('cl-radio--');
    expect(r1.querySelector('.cl-radio__box')?.className).toContain('cl-radio--default');
    expect(r1.querySelector('.cl-radio__indicator')).not.toBeNull();
    expect(r1.getAttribute('aria-checked')).toBe('true');
    expect(r2.querySelector('.cl-radio__indicator')).toBeNull();
    expect(r3.querySelector('.cl-radio__box')?.className).toContain('cl-radio--disabled');

    fireEvent.click(r2);
    expect(onValueChange).toHaveBeenCalledWith('opt2');
  });

  it('renders FilePicker constraints, localized copy, image guidance, and error wiring', () => {
    const onChange = jest.fn();
    const { container, rerender } = render(
      <FilePicker
        id="avatar"
        label="Avatar image"
        accept=".png,.jpg"
        maxSizeBytes={1024 * 1024}
        {...FILE_PICKER_COPY}
        onChange={onChange}
      />,
    );

    expect(screen.getByText('Avatar image')).toBeDefined();
    expect(screen.getByText('Accepted formats: .png,.jpg • Max size: 1 MB')).toBeDefined();
    const input = screen.getByLabelText('Avatar image');
    const zone = input.closest('.cl-file-picker')?.querySelector('.cl-file-picker__zone');
    expect(zone?.className).toContain('cl-file-picker__zone');

    rerender(
      <FilePicker
        id="avatar"
        label="Avatar image"
        accept=".png,.jpg"
        error="Invalid file type"
        {...FILE_PICKER_COPY}
        onChange={onChange}
      />,
    );
    expect(screen.getByRole('alert').textContent).toBe('Invalid file type');
    expect(input.getAttribute('aria-describedby')).toContain('avatar-error');

    rerender(
      <FilePicker
        id="avatar-es"
        label="Imagen de perfil"
        accept=".png,.jpg"
        maxSizeBytes={1024 * 1024}
        clearLabel="Quitar archivo seleccionado"
        promptText="Elegí un archivo o arrastralo aquí."
        promptDraggingText="Soltá el archivo aquí"
        acceptedFormatsLabel="Formatos aceptados: .png,.jpg"
        maxSizeLabel="Tamaño máximo: 1 MB"
        clearButtonText="Borrar"
        formatFilesSelected={(count) => `${count} archivos seleccionados`}
        onChange={jest.fn()}
      />,
    );
    expect(screen.getByText('Elegí un archivo o arrastralo aquí.')).toBeDefined();
    expect(screen.getByText('Formatos aceptados: .png,.jpg • Tamaño máximo: 1 MB')).toBeDefined();
    expect(screen.queryByText('Choose a file or drag it here.')).toBeNull();
    expect(screen.queryByText(/Accepted formats/)).toBeNull();

    rerender(
      <FilePicker
        id="image-picker"
        label="Organization emblem"
        accept="image/*"
        {...FILE_PICKER_COPY}
        acceptedFormatsLabel="PNG, JPG, SVG or WebP."
      />,
    );
    expect(container.querySelector('.cl-file-picker__prompt')?.textContent).toBe(
      'Choose a file or drag it here. PNG, JPG, SVG or WebP.',
    );
    expect(screen.queryByText(/image\/\*/)).toBeNull();
  });

  it('handles FilePicker file selection, clear, keyboard/drag/drop, and disabled interactions', () => {
    const onChange = jest.fn();
    const onClear = jest.fn();
    const { rerender } = render(
      <FilePicker
        id="file-interactions"
        label="Upload test"
        hint="Help text"
        required
        {...FILE_PICKER_COPY}
        onChange={onChange}
        onClear={onClear}
      />,
    );

    const input = screen.getByLabelText(/Upload test/) as HTMLInputElement;
    const zone = input.closest('.cl-file-picker')?.querySelector('.cl-file-picker__zone');
    expect(zone).toBeDefined();
    expect(input.getAttribute('aria-describedby')).toContain('file-interactions-hint');

    const clickSpy = jest.spyOn(input, 'click').mockImplementation(() => {});
    if (zone) {
      fireEvent.click(zone);
      expect(clickSpy).toHaveBeenCalled();

      fireEvent.dragOver(zone, { dataTransfer: { files: [] } });
      expect(zone.className).toContain('cl-file-picker--drag-active');
      fireEvent.dragLeave(zone);
      expect(zone.className).not.toContain('cl-file-picker--drag-active');

      const file = new File(['content'], 'test.png', { type: 'image/png' });
      fireEvent.drop(zone, { dataTransfer: { files: [file] } });
      expect(onChange).toHaveBeenCalled();
    }

    const file2 = new File(['content2'], 'test2.png', { type: 'image/png' });
    fireEvent.change(input, { target: { files: [file2] } });
    expect(onChange).toHaveBeenCalled();

    const clearBtn = screen.getByRole('button', { name: /Clear selected file/ });
    fireEvent.click(clearBtn);
    expect(onClear).toHaveBeenCalled();

    rerender(
      <FilePicker
        id="file-interactions"
        label="Upload test"
        disabled
        {...FILE_PICKER_COPY}
        onChange={onChange}
      />,
    );
    clickSpy.mockClear();
    if (zone) {
      fireEvent.click(zone);
      expect(clickSpy).not.toHaveBeenCalled();
      const file = new File(['content'], 'test.png', { type: 'image/png' });
      fireEvent.dragOver(zone, { dataTransfer: { files: [] } });
      fireEvent.drop(zone, { dataTransfer: { files: [file] } });
    }
  });

  it('exercises Select DOM interop shims for innerHTML, querySelectorAll, and option change', () => {
    const onValueChange = jest.fn();
    render(
      <Select
        id="dom-select"
        name="role"
        aria-label="Role"
        required
        onValueChange={onValueChange}
        options={[
          { value: 'admin', label: 'Admin' },
          { value: 'viewer', label: 'Viewer' },
        ]}
        value="admin"
      />,
    );
    const select = screen.getByRole('combobox', { name: 'Role' });
    expect(select.getAttribute('aria-required')).toBe('true');

    // querySelectorAll option shim
    const options = select.querySelectorAll('option');
    expect(options.length).toBe(2);
    expect(select.querySelectorAll('option:checked').length).toBe(1);

    // change event
    fireEvent.change(select, { target: { value: 'viewer' } });
    expect(onValueChange).toHaveBeenCalledWith('viewer');
  });

  it('keeps querySelectorAll depth constant across 50 re-renders, restores native descriptors on unmount, and escapes option HTML', () => {
    const protoQsaSpy = jest.spyOn(Element.prototype, 'querySelectorAll');
    const onValueChange = jest.fn();
    const { container, rerender, unmount } = render(
      <Select
        aria-label="Escape test"
        onValueChange={onValueChange}
        options={[{ value: 'a', label: 'A' }]}
        value="a"
      />,
    );

    const trigger = container.querySelector('button.cl-select') as HTMLButtonElement;
    const initialQuerySelectorAll = trigger.querySelectorAll;

    for (let index = 1; index <= 50; index += 1) {
      rerender(
        <Select
          aria-label="Escape test"
          onValueChange={jest.fn()}
          options={[
            {
              value: `v-${index}"&<>'`,
              label: `<script>alert(${index})</script> & "label" 'ok'`,
            },
          ]}
          value={`v-${index}"&<>'`}
        />,
      );
    }

    expect(trigger.querySelectorAll).toBe(initialQuerySelectorAll);
    protoQsaSpy.mockClear();
    trigger.querySelectorAll('.cl-select__icon');
    expect(protoQsaSpy).toHaveBeenCalledTimes(1);
    protoQsaSpy.mockRestore();

    const synthesizedOptions = trigger.querySelectorAll('option');
    expect(synthesizedOptions).toHaveLength(1);
    expect((synthesizedOptions[0] as HTMLOptionElement).value).toBe('v-50"&<>\'');

    const html = trigger.innerHTML;
    expect(html).not.toContain('<script>');
    expect(html).toContain(
      '<option value="v-50&quot;&amp;&lt;&gt;&#39;">&lt;script&gt;alert(50)&lt;/script&gt; &amp; &quot;label&quot; &#39;ok&#39;</option>',
    );

    unmount();
    expect(Object.getOwnPropertyDescriptor(trigger, 'querySelectorAll')).toBeUndefined();
    expect(Object.getOwnPropertyDescriptor(trigger, 'innerHTML')).toBeUndefined();
    expect(Object.getOwnPropertyDescriptor(trigger, 'value')).toBeUndefined();
    expect(Object.getOwnPropertyDescriptor(trigger, 'options')).toBeUndefined();
  });
});

describe('Form', () => {
  it('renders a direct <form> with no wrapper, passes noValidate, and calls onSubmit', () => {
    const onSubmit = jest.fn((event: React.FormEvent) => event.preventDefault());
    const { container } = render(
      <Form noValidate onSubmit={onSubmit}>
        <button type="submit">Go</button>
      </Form>,
    );
    const form = container.querySelector('form');
    expect(form).not.toBeNull();
    expect(form?.className).toContain('cl-form');
    expect(form?.parentElement).toBe(container);
    expect(container.querySelector('.cl-container')).toBeNull();
    expect(form?.getAttribute('style')).toBeNull();
    expect(form?.noValidate).toBe(true);
    fireEvent.submit(form as HTMLFormElement);
    expect(onSubmit).toHaveBeenCalledTimes(1);
  });
});

describe('Card compound subparts', () => {
  it('renders header/title/description/content/footer, chamfer override, region role, and CardSection', () => {
    const { rerender } = render(
      <Card>
        <CardHeader>
          <CardTitle>Título</CardTitle>
          <CardDescription>Descripción</CardDescription>
        </CardHeader>
        <CardContent>Contenido</CardContent>
        <CardFooter>Pie</CardFooter>
      </Card>,
    );
    expect(screen.getByRole('heading', { level: 3 }).textContent).toBe('Título');
    expect(screen.getByText('Descripción').className).toContain('cl-card__description');
    expect(screen.getByText('Contenido').className).toContain('cl-card__content');
    expect(screen.getByText('Pie').className).toContain('cl-card__footer');

    rerender(
      <Card className="cl-chamfer" aria-label="Region Card">
        <CardSection>Band content</CardSection>
      </Card>,
    );
    const card = screen.getByRole('region', { name: 'Region Card' });
    expect(card.className).toBe('cl-card cl-chamfer');
    expect(screen.getByText('Band content').className).toContain('cl-band');
  });
});

describe('governance rules: atoms hold no state/data access', () => {
  const atomsDir = join(dirname(fileURLToPath(import.meta.url)));
  const sourceFiles = readdirSync(atomsDir).filter(
    (file) => file.endsWith('.tsx') && !file.endsWith('.test.tsx'),
  );

  it.each(sourceFiles)('%s does not import api-client.js', (file) => {
    const source = readFileSync(join(atomsDir, file), 'utf8');
    expect(source).not.toMatch(/api-client\.js/);
  });

  it.each(sourceFiles)('%s does not hardcode an external margin', (file) => {
    const source = readFileSync(join(atomsDir, file), 'utf8');
    expect(source).not.toMatch(/\bmargin(?:-block|-inline)?(?:-start|-end)?\s*:/);
  });
});

describe('form-control native theme contract', () => {
  const cssPath = join(
    dirname(fileURLToPath(import.meta.url)),
    '../../../../styles/control/04-forms-settings-and-seeding.css',
  );
  const css = readFileSync(cssPath, 'utf8');

  it('lets the document theme select the native form-control palette', () => {
    expect(css).not.toContain('color-scheme: dark;');
    expect(css).not.toContain('filter: invert(0.8);');
  });

  it('declares custom dark appearance for checkboxes', () => {
    expect(css).toMatch(/input\[type=['"]checkbox['"]\]\.cl-checkbox/);
    expect(css).toContain('appearance: none;');
  });

  it('declares custom file selector button styling', () => {
    expect(css).toMatch(/\.cl-input\[type=['"]file['"]\]::file-selector-button/);
  });

  it('declares link styling with cyan-400 state-live token', () => {
    expect(css).toContain('.cl-link');
    expect(css).toContain('var(--cl-state-live)');
  });
});

describe('Button atom CTA treatments', () => {
  const VARIANTS = ['primary', 'secondary', 'destructive', 'destructive-outline'] as const;

  it('renders every variant class, chamfered control geometry, defaults, and caller chamfer override', () => {
    const { rerender } = render(
      <>
        {VARIANTS.map((variant) => (
          <Button key={variant} variant={variant}>
            {variant}
          </Button>
        ))}
        <Button>DefaultPublish</Button>
      </>,
    );
    for (const variant of VARIANTS) {
      const className = screen.getByRole('button', { name: variant }).className;
      expect(className).toContain(`cl-btn--${variant}`);
      expect(className).toContain('cl-chamfer');
      expect(className).toContain('cl-chamfer--control');
    }
    const defaultClass = screen.getByRole('button', { name: 'DefaultPublish' }).className;
    expect(defaultClass).toContain('cl-btn--primary');
    expect(defaultClass).toContain('cl-focusable');

    rerender(<Button className="cl-chamfer cl-chamfer--tr">Publish</Button>);
    const customClass = screen.getByRole('button', { name: 'Publish' }).className;
    expect(customClass.match(/cl-chamfer(?![\w-])/g)).toHaveLength(1);
    expect(customClass).toContain('cl-chamfer--tr');
  });
});

describe('LinkButton atom: Button styling on a real anchor', () => {
  const VARIANTS = ['primary', 'secondary', 'destructive', 'destructive-outline'] as const;

  it('renders every variant class, defaults, chamfered geometry, and caller chamfer override on <a>', () => {
    const { rerender } = render(
      <>
        {VARIANTS.map((variant) => (
          <LinkButton key={variant} href={`/${variant}`} variant={variant}>
            {variant}
          </LinkButton>
        ))}
        <LinkButton href="/somewhere">DefaultGo</LinkButton>
      </>,
    );
    for (const variant of VARIANTS) {
      const link = screen.getByRole('link', { name: variant });
      expect(link.className).toContain(`cl-btn--${variant}`);
      expect(link.getAttribute('href')).toBe(`/${variant}`);
    }
    const defaultClass = screen.getByRole('link', { name: 'DefaultGo' }).className;
    expect(defaultClass).toContain('cl-btn--primary');
    expect(defaultClass).toContain('cl-chamfer');
    expect(defaultClass).toContain('cl-chamfer--control');
    expect(defaultClass).toContain('cl-focusable');

    rerender(
      <LinkButton className="cl-chamfer cl-chamfer--tr" href="/somewhere">
        Go
      </LinkButton>,
    );
    const customClass = screen.getByRole('link', { name: 'Go' }).className;
    expect(customClass.match(/cl-chamfer(?![\w-])/g)).toHaveLength(1);
    expect(customClass).toContain('cl-chamfer--tr');
  });
});
