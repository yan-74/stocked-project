import { useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import parse from 'html-react-parser';
import BTViz from '../Visualizers/BT-Visualizer.jsx';
import { useAuth } from '../../auth/useAuth';
import './Lesson.css';
import './CreateCourse.css';

const ALLOWED_DIFFICULTY = new Set(['beginner', 'intermediate', 'advanced']);
const ALLOWED_EXERCISE_TYPES = new Set(['multiple-choice', 'true-false', 'short-answer']);

const MAX_LENGTH = {
	courseTitle: 255,
	courseDescription: 2000,
	lessonTitle: 255,
	lessonDescription: 2000,
	sectionHeading: 255,
	sectionImage: 1000,
	exerciseTitle: 255,
	exerciseType: 50,
	exerciseLegend: 2000,
	correctAnswer: 255,
	optionValue: 255,
	optionLabel: 255,
	candleTime: 32,
};

// Build the default shape for a lesson section row.
function createEmptySection() {
	return {
		heading: '',
		image: '',
		paragraphs: '',
		list: '',
	};
}

// Build the default shape for an exercise row.
function createEmptyExercise() {
	return {
		title: '',
		type: 'multiple-choice',
		legend: '',
		correctAnswer: '',
		options: '',
		data: '',
	};
}

// Build the default shape for a lesson, including one blank section
// and one blank exercise so the author has a visible starting point.
function createEmptyLesson() {
	return {
		title: '',
		description: '',
		sections: [createEmptySection()],
		exercises: [createEmptyExercise()],
	};
}

// Build the initial course form state used on first render and after reset.
function createInitialForm() {
	return {
		title: '',
		description: '',
		difficulty: '',
		lessons: [createEmptyLesson()],
	};
}

// Detect whether a section contains any author-entered content.
function hasSectionContent(section) {
	return Boolean(
		section.heading.trim() ||
		section.image.trim() ||
		section.paragraphs.trim() ||
		section.list.trim()
	);
}

// Detect whether an exercise contains any author-entered content.
function hasExerciseContent(exercise) {
	return Boolean(
		exercise.title.trim() ||
		exercise.legend.trim() ||
		exercise.correctAnswer.trim() ||
		exercise.options.trim() ||
		exercise.data.trim()
	);
}

// Detect whether a lesson contains its own content or nested section/exercise content.
function hasLessonContent(lesson) {
	return Boolean(
		lesson.title.trim() ||
		lesson.description.trim() ||
		lesson.sections.some(hasSectionContent) ||
		lesson.exercises.some(hasExerciseContent)
	);
}

// Validate optional image URLs before they are submitted to the backend.
function isValidHttpUrl(value) {
	try {
		const url = new URL(value);
		return url.protocol === 'http:' || url.protocol === 'https:';
	} catch {
		return false;
	}
}

function addMaxLengthError(errors, path, value, maxLength, label) {
	if (value.length > maxLength) {
		errors[path] = `${label} must be at most ${maxLength} characters.`;
	}
}

function findDuplicateOptionValues(options) {
	const seen = new Set();
	const duplicates = new Set();

	for (const option of options) {
		if (seen.has(option.value)) {
			duplicates.add(option.value);
			continue;
		}
		seen.add(option.value);
	}

	return [...duplicates];
}

function hasValidCandleShape(row) {
	if (row.high < row.low) return false;
	if (row.open < row.low || row.open > row.high) return false;
	if (row.close < row.low || row.close > row.high) return false;
	return true;
}

// Parse the multiline options textarea into the array format expected by the API.
function parseOptionLines(rawOptions) {
	const invalidLineNumbers = [];
	// Each non-empty line becomes one option. `value | label` is supported,
	// but a single token is also valid and is reused as the label.
	const options = rawOptions
		.split('\n')
		.map((line, index) => ({ line: line.trim(), lineNumber: index + 1 }))
		.filter(({ line }) => Boolean(line))
		.map(({ line, lineNumber }) => {
			const [rawValue, ...rawLabelParts] = line.split('|');
			const value = rawValue?.trim() ?? '';
			const label = rawLabelParts.join('|').trim() || value;

			if (!value) {
				invalidLineNumbers.push(lineNumber);
				return null;
			}

			if (value.length > MAX_LENGTH.optionValue || label.length > MAX_LENGTH.optionLabel) {
				invalidLineNumbers.push(lineNumber);
				return null;
			}

			return { value, label };
		})
		.filter(Boolean);

	return { options, invalidLineNumbers };
}

// Parse the multiline candle textarea into validated OHLC rows for the API.
function parseDataLines(rawData) {
	const invalidLineNumbers = [];
	// Candlestick rows must match the backend shape exactly:
	// time, open, high, low, close
	const data = rawData
		.split('\n')
		.map((line, index) => ({ line: line.trim(), lineNumber: index + 1 }))
		.filter(({ line }) => Boolean(line))
		.map(({ line, lineNumber }) => {
			const parts = line.split(',').map((part) => part.trim());
			if (parts.length !== 5) {
				invalidLineNumbers.push(lineNumber);
				return null;
			}

			const [time, open, high, low, close] = parts;
			const row = {
				time,
				open: Number(open),
				high: Number(high),
				low: Number(low),
				close: Number(close),
			};

			if (
				!row.time ||
				row.time.length > MAX_LENGTH.candleTime ||
				!Number.isFinite(row.open) ||
				!Number.isFinite(row.high) ||
				!Number.isFinite(row.low) ||
				!Number.isFinite(row.close) ||
				!hasValidCandleShape(row)
			) {
				invalidLineNumbers.push(lineNumber);
				return null;
			}

			return row;
		})
		.filter(Boolean);

	return { data, invalidLineNumbers };
}

// Perform full client-side validation and return both error messages and
// normalized nested data ready for the chained create requests.
function validateCreateCourseForm(formData) {
	const errors = {};
	const courseTitle = formData.title.trim();
	const courseDescription = formData.description.trim();
	const difficulty = formData.difficulty.trim().toLowerCase();

	if (!courseTitle) {
		errors['course.title'] = 'Course title is required.';
	}
	addMaxLengthError(errors, 'course.title', courseTitle, MAX_LENGTH.courseTitle, 'Course title');
	addMaxLengthError(errors, 'course.description', courseDescription, MAX_LENGTH.courseDescription, 'Course description');

	if (!difficulty) {
		errors['course.difficulty'] = 'Select a difficulty.';
	} else if (!ALLOWED_DIFFICULTY.has(difficulty)) {
		errors['course.difficulty'] = 'Select a valid difficulty.';
	}

	const normalizedLessons = formData.lessons
		.map((lesson, lessonIndex) => {
			// A lesson can stay blank in the UI, but once any nested content is added
			// it becomes a real lesson and must meet the required fields.
			const lessonHasContent = hasLessonContent(lesson);
			const title = lesson.title.trim();
			const description = lesson.description.trim();
			addMaxLengthError(errors, `lesson.${lessonIndex}.title`, title, MAX_LENGTH.lessonTitle, 'Lesson title');
			addMaxLengthError(errors, `lesson.${lessonIndex}.description`, description, MAX_LENGTH.lessonDescription, 'Lesson description');

			if (lessonHasContent && !title) {
				errors[`lesson.${lessonIndex}.title`] = 'Lesson title is required when the lesson has content.';
			}

			const sections = lesson.sections
				.map((section, sectionIndex) => {
					const heading = section.heading.trim();
					const image = section.image.trim();
					const paragraphs = section.paragraphs
						.split('\n')
						.map((paragraph) => paragraph.trim())
						.filter(Boolean);
					const list = section.list
						.split('\n')
						.map((item) => item.trim())
						.filter(Boolean);

					addMaxLengthError(
						errors,
						`section.${lessonIndex}.${sectionIndex}.heading`,
						heading,
						MAX_LENGTH.sectionHeading,
						'Section heading'
					);
					addMaxLengthError(
						errors,
						`section.${lessonIndex}.${sectionIndex}.image`,
						image,
						MAX_LENGTH.sectionImage,
						'Section image URL'
					);

					if (image && !isValidHttpUrl(image)) {
						errors[`section.${lessonIndex}.${sectionIndex}.image`] = 'Use a valid http:// or https:// image URL.';
					}

					return { heading, image, paragraphs, list };
				})
				.filter(
					(section) =>
						section.heading ||
						section.image ||
						section.paragraphs.length > 0 ||
						section.list.length > 0
				);

			const exercises = lesson.exercises
				.map((exercise, exerciseIndex) => {
					// Parse textarea-driven authoring into the array/object payloads that
					// the backend exercise route already expects.
					const exerciseHasContent = hasExerciseContent(exercise);
					const title = exercise.title.trim();
					const type = exercise.type.trim();
					const legend = exercise.legend.trim();
					const correctAnswer = exercise.correctAnswer.trim();
					const normalizedType = type.toLowerCase();
					const { options, invalidLineNumbers: invalidOptionLines } = parseOptionLines(exercise.options);
					const { data, invalidLineNumbers: invalidDataLines } = parseDataLines(exercise.data);

					addMaxLengthError(
						errors,
						`exercise.${lessonIndex}.${exerciseIndex}.title`,
						title,
						MAX_LENGTH.exerciseTitle,
						'Exercise title'
					);
					addMaxLengthError(
						errors,
						`exercise.${lessonIndex}.${exerciseIndex}.type`,
						type,
						MAX_LENGTH.exerciseType,
						'Exercise type'
					);
					addMaxLengthError(
						errors,
						`exercise.${lessonIndex}.${exerciseIndex}.legend`,
						legend,
						MAX_LENGTH.exerciseLegend,
						'Exercise legend'
					);
					addMaxLengthError(
						errors,
						`exercise.${lessonIndex}.${exerciseIndex}.correctAnswer`,
						correctAnswer,
						MAX_LENGTH.correctAnswer,
						'Correct answer'
					);

					if (exerciseHasContent && !title) {
						errors[`exercise.${lessonIndex}.${exerciseIndex}.title`] = 'Exercise title is required.';
					}

					if (exerciseHasContent && !type) {
						errors[`exercise.${lessonIndex}.${exerciseIndex}.type`] = 'Exercise type is required.';
					} else if (exerciseHasContent && !ALLOWED_EXERCISE_TYPES.has(normalizedType)) {
						errors[`exercise.${lessonIndex}.${exerciseIndex}.type`] = 'Exercise type is invalid.';
					}

					if (exerciseHasContent && !correctAnswer) {
						errors[`exercise.${lessonIndex}.${exerciseIndex}.correctAnswer`] = 'Correct answer is required.';
					}

					if (invalidOptionLines.length > 0) {
						errors[`exercise.${lessonIndex}.${exerciseIndex}.options`] = `Invalid option format on line(s): ${invalidOptionLines.join(', ')}.`;
					}

					if (invalidDataLines.length > 0) {
						errors[`exercise.${lessonIndex}.${exerciseIndex}.data`] = `Invalid candle data on line(s): ${invalidDataLines.join(', ')}. Use time, open, high, low, close.`;
					}

					if (exerciseHasContent && normalizedType === 'multiple-choice') {
						if (options.length < 2) {
							errors[`exercise.${lessonIndex}.${exerciseIndex}.options`] = 'Multiple-choice exercises need at least 2 valid options.';
						}

						const duplicateValues = findDuplicateOptionValues(options);
						if (duplicateValues.length > 0) {
							errors[`exercise.${lessonIndex}.${exerciseIndex}.options`] = 'Option values must be unique.';
						}

						if (exerciseHasContent && normalizedType === 'short-answer') {
							if (options.length > 0) {
								errors[`exercise.${lessonIndex}.${exerciseIndex}.options`] = 'Short-answer exercises must not include options.';
							}
						}

						if (correctAnswer && !options.some((option) => option.value === correctAnswer)) {
							errors[`exercise.${lessonIndex}.${exerciseIndex}.correctAnswer`] = 'Correct answer must match one option value exactly.';
						}
					}

					if (exerciseHasContent && normalizedType === 'true-false') {
						if (options.length > 0) {
							errors[`exercise.${lessonIndex}.${exerciseIndex}.options`] = 'True/false exercises must not include options.';
						}

						const ca = correctAnswer.toLowerCase();
						if (correctAnswer && ca !== 'true' && ca !== 'false') {
							errors[`exercise.${lessonIndex}.${exerciseIndex}.correctAnswer`] = 'Correct answer must be "true" or "false".';
						}
					}

					return { title, type: normalizedType, legend, correctAnswer, options, data };
				})
				.filter(
					(exercise) =>
						exercise.title ||
						exercise.legend ||
						exercise.correctAnswer ||
						exercise.options.length > 0 ||
						exercise.data.length > 0
				);

			return { title, description, sections, exercises };
		})
		.filter((lesson) => lesson.title || lesson.description || lesson.sections.length > 0 || lesson.exercises.length > 0);

	if (normalizedLessons.length === 0) {
		errors['course.lessons'] = 'Add at least one lesson with content before creating the course.';
	}

	return {
		errors,
		normalizedLessons,
		normalizedCourse: {
			title: courseTitle,
			description: courseDescription,
			difficulty,
		},
	};
}

// Convert authoring form data into a clean, student-facing preview payload.
function buildPreviewLesson(lesson, lessonIndex) {
	const title = lesson.title.trim() || `Lesson ${lessonIndex + 1}`;
	const description = lesson.description.trim();
	const sections = lesson.sections
		.map((section) => {
			if (!hasSectionContent(section)) {
				return null;
			}

			const paragraphs = section.paragraphs
				.split('\n')
				.map((paragraph) => paragraph.trim())
				.filter(Boolean);
			const list = section.list
				.split('\n')
				.map((item) => item.trim())
				.filter(Boolean);

			return {
				heading: section.heading.trim(),
				image: section.image.trim(),
				paragraphs,
				list,
			};
		})
		.filter(Boolean);

	const exercises = lesson.exercises
		.map((exercise) => {
			if (!hasExerciseContent(exercise) && !exercise.title.trim()) {
				return null;
			}

			const { options } = parseOptionLines(exercise.options);
			const { data } = parseDataLines(exercise.data);

			return {
				title: exercise.title.trim() || 'Untitled Exercise',
				type: exercise.type,
				legend: exercise.legend.trim(),
				options,
				data,
			};
		})
		.filter(Boolean);

	return {
		title,
		description,
		sections,
		exercises,
		hasContent: Boolean(
			lesson.title.trim() ||
			description ||
			sections.length > 0 ||
			exercises.length > 0
		),
	};
}

function formatOptionLines(options) {
	if (!Array.isArray(options) || options.length === 0) return '';
	return options
		.map((option) => {
			const value = String(option?.value ?? '').trim();
			const label = String(option?.label ?? '').trim();
			if (!value) return '';
			if (label && label !== value) {
				return `${value} | ${label}`;
			}
			return value;
		})
		.filter(Boolean)
		.join('\n');
}

function formatCandleLines(data) {
	if (!Array.isArray(data) || data.length === 0) return '';
	return data
		.map((row) => {
			const time = String(row?.time ?? '').trim();
			const open = row?.open ?? '';
			const high = row?.high ?? '';
			const low = row?.low ?? '';
			const close = row?.close ?? '';
			return `${time}, ${open}, ${high}, ${low}, ${close}`.trim();
		})
		.filter(Boolean)
		.join('\n');
}

function normalizeLessonForForm(lesson) {
	const sections = Array.isArray(lesson?.sections) ? lesson.sections : [];
	const exercises = Array.isArray(lesson?.exercises) ? lesson.exercises : [];

	const normalizedSections = sections.length > 0
		? sections.map((section) => ({
			heading: section?.heading ?? '',
			image: section?.image ?? '',
			paragraphs: Array.isArray(section?.paragraphs) ? section.paragraphs.join('\n') : '',
			list: Array.isArray(section?.list) ? section.list.join('\n') : '',
		}))
		: [createEmptySection()];

	const normalizedExercises = exercises.length > 0
		? exercises.map((exercise) => ({
			title: exercise?.title ?? '',
			type: exercise?.type ?? 'multiple-choice',
			legend: exercise?.legend ?? '',
			correctAnswer: exercise?.correct_answer ?? '',
			options: formatOptionLines(exercise?.options),
			data: formatCandleLines(exercise?.data),
		}))
		: [createEmptyExercise()];

	return {
		title: lesson?.title ?? '',
		description: lesson?.description ?? '',
		sections: normalizedSections,
		exercises: normalizedExercises,
	};
}

function buildFormDataFromCourse(course) {
	const lessons = Array.isArray(course?.lessons) ? course.lessons : [];
	const normalizedLessons = lessons.length > 0
		? lessons.map((lesson) => normalizeLessonForForm(lesson))
		: [createEmptyLesson()];

	return {
		title: course?.title ?? '',
		description: course?.description ?? '',
		difficulty: course?.difficulty ?? '',
		lessons: normalizedLessons,
	};
}

function buildAuthoringSnapshot(formData) {
	const { normalizedLessons, normalizedCourse } = validateCreateCourseForm(formData);
	return JSON.stringify({
		course: normalizedCourse,
		lessons: normalizedLessons,
	});
}

// CreateCourse manages the authoring UI for a course and its nested lessons,
// sections, and exercises before sending everything to the backend.
function CreateCourse() {
	// Router navigation is used after a successful save.
	const navigate = useNavigate();
	const { courseId } = useParams();
	const isEditMode = Boolean(courseId);
	// Auth session provides the bearer token required by protected authoring routes.
	const { session } = useAuth();
	// Main nested form state for the entire course authoring flow.
	const [formData, setFormData] = useState(createInitialForm);
	const [isLoadingCourse, setIsLoadingCourse] = useState(isEditMode);
	const [loadError, setLoadError] = useState('');
	const initialSnapshotRef = useRef('');
	// Prevent duplicate submissions while the request chain is running.
	const [isSubmitting, setIsSubmitting] = useState(false);
	// Display request-level or validation summary errors near the submit button.
	const [submitError, setSubmitError] = useState('');
	// Store field-specific validation messages using path-like keys.
	const [validationErrors, setValidationErrors] = useState({});
	// Track fields the author has touched so validation is shown as they type.
	const [touchedFields, setTouchedFields] = useState({});
	const [openLessonPreviews, setOpenLessonPreviews] = useState({});

	useEffect(() => {
		if (!isEditMode) {
			setIsLoadingCourse(false);
			return;
		}

		if (!session?.access_token) {
			return;
		}

		let isMounted = true;

		async function loadCourse() {
			setIsLoadingCourse(true);
			setLoadError('');
			try {
				const res = await fetch(`/api/create-course/courses/${courseId}/authoring`, {
					headers: {
						Authorization: `Bearer ${session.access_token}`,
					},
				});
				const payload = await res.json().catch(() => ({}));
				if (!res.ok) {
					throw new Error(payload.error || 'Failed to load course for editing.');
				}

				const nextFormData = buildFormDataFromCourse(payload.course);
				if (isMounted) {
					setFormData(nextFormData);
					setTouchedFields({});
					setValidationErrors({});
					setOpenLessonPreviews({});
					initialSnapshotRef.current = buildAuthoringSnapshot(nextFormData);
				}
			} catch (error) {
				if (isMounted) {
					setLoadError(error.message || 'Failed to load course for editing.');
				}
			} finally {
				if (isMounted) {
					setIsLoadingCourse(false);
				}
			}
		}

		loadCourse();

		return () => {
			isMounted = false;
		};
	}, [courseId, isEditMode, session?.access_token]);

	// Remove one field error as soon as the user edits that specific field again.
	function clearValidationError(path) {
		setValidationErrors((current) => {
			if (!current[path]) {
				return current;
			}

			const next = { ...current };
			delete next[path];
			return next;
		});
	}

	// Read a field-specific error message from the validation map.
	function getFieldError(path) {
		return validationErrors[path] || '';
	}

	function markFieldTouched(path) {
		setTouchedFields((current) => {
			if (current[path]) {
				return current;
			}
			return { ...current, [path]: true };
		});
	}

	function toggleLessonPreview(index) {
		setOpenLessonPreviews((current) => ({
			...current,
			[index]: !current[index],
		}));
	}

	function renderLessonPreview(previewLesson, lessonIndex, isOpen) {
		if (!isOpen) {
			return null;
		}

		return (
			<div
				className="create-course-lesson-preview"
				aria-label={`Preview for lesson ${lessonIndex + 1}`}
			>
				<h2>Preview for lesson {lessonIndex + 1}</h2>
				<p className="create-course-preview-muted">
					This is how the lesson will look to students.
				</p>
				<section className="lesson-page" aria-label={`Lesson ${lessonIndex + 1} preview`}>
					<header className="lesson-header">
						<span className="lesson-back-link">Preview only</span>
						<h1 className="lesson-title">{previewLesson.title}</h1>
					</header>

					{previewLesson.sections.length > 0 ? (
						<section className="lesson-content" aria-label="Lesson content">
							{previewLesson.sections.map((section, sectionIndex) => (
								<article key={`preview-section-${lessonIndex}-${sectionIndex}`} className="lesson-section-card">
									<h2 className="lesson-section-heading">{section.heading}</h2>

									{section.image ? (
										<img
											className="lesson-section-image"
											src={section.image}
											alt={section.heading || 'Lesson section image'}
										/>
									) : null}
									{section.paragraphs.map((paragraph, paragraphIndex) => (
										<p
											key={`preview-paragraph-${lessonIndex}-${sectionIndex}-${paragraphIndex}`}
											className="lesson-section-paragraph"
										>
											{parse(paragraph)}
										</p>
									))}
									{section.list.length > 0 ? (
										<ul className="lesson-section-list">
											{section.list.map((item, itemIndex) => (
												<li key={`preview-list-${lessonIndex}-${sectionIndex}-${itemIndex}`}>{parse(item)}</li>
											))}
										</ul>
									) : null}
								</article>
							))}
						</section>
					) : null}

					{previewLesson.exercises.length > 0
						? previewLesson.exercises.map((exercise, exerciseIndex) => (
								<section
									key={`preview-exercise-${lessonIndex}-${exerciseIndex}`}
									className="lesson-exercise-card"
								>
									<h3 className="lesson-exercise-title">{exercise.title}</h3>
									{exercise.data.length > 0 ? <BTViz data={exercise.data} /> : null}
									<form
										className="lesson-exercise-form"
										onSubmit={(event) => event.preventDefault()}
									>
										<fieldset className="lesson-exercise-fieldset" disabled>
											<legend>{parse(exercise.legend || '')}</legend>
											{exercise.type === 'multiple-choice' ? (
												<ul className="lesson-options-list">
													{exercise.options.map((option, optionIndex) => (
														<li
															key={`preview-option-${lessonIndex}-${exerciseIndex}-${optionIndex}`}
															className="lesson-option-item"
														>
															<input
																type="radio"
																name={`preview-exercise-${lessonIndex}-${exerciseIndex}`}
																value={option.value}
																readOnly
															/>
															<label>{option.label}</label>
														</li>
													))}
												</ul>
											) : exercise.type === 'true-false' ? (
												<ul className="lesson-options-list">
													{['true', 'false'].map((value) => (
														<li key={value} className="lesson-option-item">
															<input
																type="radio"
																name={`preview-exercise-${lessonIndex}-${exerciseIndex}`}
																value={value}
																readOnly
															/>
															<label>{value === 'true' ? 'True' : 'False'}</label>
														</li>
													))}
												</ul>
											) : (
												<div className="lesson-short-answer">
													<label htmlFor={`preview-short-${lessonIndex}-${exerciseIndex}`} className="sr-only">
														Answer
													</label>
													<input
														id={`preview-short-${lessonIndex}-${exerciseIndex}`}
														type="text"
														className="create-course-input"
														placeholder="Type your answer here"
														readOnly
													/>
												</div>
											)}
											<button className="lesson-submit-btn" type="button" disabled>
												Answer
											</button>
										</fieldset>
									</form>
								</section>
							))
							: null}
				</section>
			</div>
		);
	}

	// Update top-level course fields like title, description, and difficulty.
	function handleChange(event) {
		const { name, value } = event.target;
		setSubmitError('');
		const fieldPath = `course.${name}`;
		markFieldTouched(fieldPath);
		clearValidationError(fieldPath);
		setFormData((current) => ({
			...current,
			[name]: value,
		}));
	}

	// Update a single lesson field without affecting other lessons.
	function handleLessonChange(index, event) {
		const { name, value } = event.target;
		setSubmitError('');
		const fieldPath = `lesson.${index}.${name}`;
		markFieldTouched(fieldPath);
		clearValidationError(fieldPath);
		setFormData((current) => ({
			...current,
			lessons: current.lessons.map((lesson, lessonIndex) => {
				if (lessonIndex !== index) {
					return lesson;
				}

				return {
					...lesson,
					[name]: value,
				};
			}),
		}));
	}

	// Append a new blank lesson card to the course.
	function handleAddLesson() {
		setSubmitError('');
		setValidationErrors({});
		setOpenLessonPreviews({});
		setFormData((current) => ({
			...current,
			lessons: [...current.lessons, createEmptyLesson()],
		}));
	}

	// Update one nested exercise field inside a specific lesson.
	function handleExerciseChange(lessonIndex, exerciseIndex, event) {
		const { name, value } = event.target;
		setSubmitError('');
		const fieldPath = `exercise.${lessonIndex}.${exerciseIndex}.${name}`;
		markFieldTouched(fieldPath);
		clearValidationError(fieldPath);
		setFormData((current) => ({
			...current,
			lessons: current.lessons.map((lesson, currentLessonIndex) => {
				if (currentLessonIndex !== lessonIndex) {
					return lesson;
				}

				return {
					...lesson,
					exercises: lesson.exercises.map((exercise, currentExerciseIndex) => {
						if (currentExerciseIndex !== exerciseIndex) {
							return exercise;
						}

						return {
							...exercise,
							[name]: value,
						};
					}),
				};
			}),
		}));
	}

	// Append a new blank exercise to a specific lesson.
	function handleAddExercise(lessonIndex) {
		setSubmitError('');
		setValidationErrors({});
		setFormData((current) => ({
			...current,
			lessons: current.lessons.map((lesson, currentLessonIndex) => {
				if (currentLessonIndex !== lessonIndex) {
					return lesson;
				}

				return {
					...lesson,
					exercises: [...lesson.exercises, createEmptyExercise()],
				};
			}),
		}));
	}

	// Remove one exercise from a lesson while always leaving at least one visible row.
	function handleRemoveExercise(lessonIndex, exerciseIndex) {
		setSubmitError('');
		setValidationErrors({});
		setFormData((current) => ({
			...current,
			lessons: current.lessons.map((lesson, currentLessonIndex) => {
				if (currentLessonIndex !== lessonIndex) {
					return lesson;
				}

				if (lesson.exercises.length === 1) {
					return {
						...lesson,
						exercises: [createEmptyExercise()],
					};
				}

				return {
					...lesson,
					exercises: lesson.exercises.filter((_, currentExerciseIndex) => currentExerciseIndex !== exerciseIndex),
				};
			}),
		}));
	}

	// Update one nested section field inside a specific lesson.
	function handleSectionChange(lessonIndex, sectionIndex, event) {
		const { name, value } = event.target;
		setSubmitError('');
		const fieldPath = `section.${lessonIndex}.${sectionIndex}.${name}`;
		markFieldTouched(fieldPath);
		clearValidationError(fieldPath);
		setFormData((current) => ({
			...current,
			lessons: current.lessons.map((lesson, currentLessonIndex) => {
				if (currentLessonIndex !== lessonIndex) {
					return lesson;
				}

				return {
					...lesson,
					sections: lesson.sections.map((section, currentSectionIndex) => {
						if (currentSectionIndex !== sectionIndex) {
							return section;
						}

						return {
							...section,
							[name]: value,
						};
					}),
				};
			}),
		}));
	}

	// Append a new blank section to a specific lesson.
	function handleAddSection(lessonIndex) {
		setSubmitError('');
		setValidationErrors({});
		setFormData((current) => ({
			...current,
			lessons: current.lessons.map((lesson, currentLessonIndex) => {
				if (currentLessonIndex !== lessonIndex) {
					return lesson;
				}

				return {
					...lesson,
					sections: [...lesson.sections, createEmptySection()],
				};
			}),
		}));
	}

	// Remove one section from a lesson while always leaving at least one visible row.
	function handleRemoveSection(lessonIndex, sectionIndex) {
		setSubmitError('');
		setValidationErrors({});
		setFormData((current) => ({
			...current,
			lessons: current.lessons.map((lesson, currentLessonIndex) => {
				if (currentLessonIndex !== lessonIndex) {
					return lesson;
				}

				if (lesson.sections.length === 1) {
					return {
						...lesson,
						sections: [createEmptySection()],
					};
				}

				return {
					...lesson,
					sections: lesson.sections.filter((_, currentSectionIndex) => currentSectionIndex !== sectionIndex),
				};
			}),
		}));
	}

	// Remove one lesson while always leaving at least one visible lesson card.
	function handleRemoveLesson(index) {
		setSubmitError('');
		setValidationErrors({});
		setOpenLessonPreviews({});
		setFormData((current) => {
			if (current.lessons.length === 1) {
				return {
					...current,
					lessons: [createEmptyLesson()],
				};
			}

			return {
				...current,
				lessons: current.lessons.filter((_, lessonIndex) => lessonIndex !== index),
			};
		});
	}

	// Validate the form, then save the course and all nested entities in order:
	// course -> lessons -> sections -> exercises.
	async function handleSubmit(event) {
		event.preventDefault();
		if (isSubmitting) return;

		if (!session?.access_token) {
			setSubmitError(isEditMode ? 'You must be logged in to update a course.' : 'You must be logged in to create a course.');
			return;
		}

		setIsSubmitting(true);
		setSubmitError('');

		try {
			const { errors, normalizedLessons, normalizedCourse } = validateCreateCourseForm(formData);
			if (Object.keys(errors).length > 0) {
				setValidationErrors(errors);
				setSubmitError('Please fix the highlighted fields and try again.');
				return;
			}

			setValidationErrors({});

			if (isEditMode) {
				const nextSnapshot = buildAuthoringSnapshot(formData);
				if (nextSnapshot === initialSnapshotRef.current) {
					setSubmitError('No changes to save.');
					return;
				}

				const updateResponse = await fetch(`/api/create-course/courses/${courseId}`, {
					method: 'PATCH',
					headers: {
						'Content-Type': 'application/json',
						Authorization: `Bearer ${session.access_token}`,
					},
					body: JSON.stringify({
						title: normalizedCourse.title,
						description: normalizedCourse.description,
						difficulty: normalizedCourse.difficulty,
						lessons: normalizedLessons.map((lesson, index) => ({
							title: lesson.title,
							description: lesson.description,
							sort_order: index,
							sections: lesson.sections.map((section, sectionIndex) => ({
								heading: section.heading,
								image: section.image,
								paragraphs: section.paragraphs,
								list: section.list,
								sort_order: sectionIndex,
							})),
							exercises: lesson.exercises.map((exercise, exerciseIndex) => ({
								title: exercise.title,
								type: exercise.type,
								legend: exercise.legend,
								correct_answer: exercise.correctAnswer,
								options: exercise.options,
								data: exercise.data,
								sort_order: exerciseIndex,
							})),
						})),
					}),
				});

				const updatePayload = await updateResponse.json().catch(() => ({}));
				if (!updateResponse.ok) {
					throw new Error(updatePayload.error || 'Failed to update course.');
				}

				initialSnapshotRef.current = nextSnapshot;
				navigate(`/courses/${courseId}`);
				return;
			}

			const response = await fetch('/api/create-course/courses', {
				method: 'POST',
				headers: {
					'Content-Type': 'application/json',
					Authorization: `Bearer ${session.access_token}`,
				},
				body: JSON.stringify({
					title: normalizedCourse.title,
					description: normalizedCourse.description,
					difficulty: normalizedCourse.difficulty,
				}),
			});

			const payload = await response.json().catch(() => ({}));

			if (!response.ok) {
				throw new Error(payload.error || 'Failed to create course.');
			}

			for (const [index, lesson] of normalizedLessons.entries()) {
				// Authoring is saved in dependency order so nested entities always have
				// the ids they need from the previous successful request.
				const lessonResponse = await fetch(`/api/create-course/courses/${payload.course.id}/lessons`, {
					method: 'POST',
					headers: {
						'Content-Type': 'application/json',
						Authorization: `Bearer ${session.access_token}`,
					},
					body: JSON.stringify({
						title: lesson.title,
						description: lesson.description,
						sort_order: index,
					}),
				});

				const lessonPayload = await lessonResponse.json().catch(() => ({}));
				if (!lessonResponse.ok) {
					throw new Error(lessonPayload.error || 'Failed to create one of the lessons.');
				}

				for (const [sectionIndex, section] of lesson.sections.entries()) {
					const sectionResponse = await fetch(`/api/create-course/lessons/${lessonPayload.lesson.id}/sections`, {
						method: 'POST',
						headers: {
							'Content-Type': 'application/json',
							Authorization: `Bearer ${session.access_token}`,
						},
						body: JSON.stringify({
							heading: section.heading,
							image: section.image,
							paragraphs: section.paragraphs,
							list: section.list,
							sort_order: sectionIndex,
						}),
					});

					const sectionPayload = await sectionResponse.json().catch(() => ({}));
					if (!sectionResponse.ok) {
						throw new Error(sectionPayload.error || 'Failed to create one of the lesson sections.');
					}
				}

				for (const [exerciseIndex, exercise] of lesson.exercises.entries()) {
					const exerciseResponse = await fetch(`/api/create-course/lessons/${lessonPayload.lesson.id}/exercises`, {
						method: 'POST',
						headers: {
							'Content-Type': 'application/json',
							Authorization: `Bearer ${session.access_token}`,
						},
						body: JSON.stringify({
							title: exercise.title,
							type: exercise.type,
							legend: exercise.legend,
							correct_answer: exercise.correctAnswer,
							options: exercise.options,
							data: exercise.data,
							sort_order: exerciseIndex,
						}),
					});

					const exercisePayload = await exerciseResponse.json().catch(() => ({}));
					if (!exerciseResponse.ok) {
						throw new Error(exercisePayload.error || 'Failed to create one of the lesson exercises.');
					}
				}
			}

			setFormData(createInitialForm());
			navigate(`/courses/${payload.course.id}`);
		} catch (error) {
			setSubmitError(
				error.message || (isEditMode ? 'Failed to update course.' : 'Failed to create course.')
			);
		} finally {
			setIsSubmitting(false);
		}
	}

	useEffect(() => {
		const { errors } = validateCreateCourseForm(formData);
		const nextErrors = Object.fromEntries(
			Object.entries(errors).filter(([path]) => touchedFields[path])
		);
		setValidationErrors(nextErrors);
	}, [formData, touchedFields]);

	if (isEditMode && isLoadingCourse) {
		return (
			<section className="create-course-page" aria-label="Edit course loading">
				<div className="create-course-shell">
					<header className="create-course-header">
						<p className="create-course-eyebrow">Course Authoring</p>
						<h1 className="create-course-title">Loading course...</h1>
						<p className="create-course-subtitle">Preparing your course details for editing.</p>
					</header>
				</div>
			</section>
		);
	}

	if (isEditMode && loadError) {
		return (
			<section className="create-course-page" aria-label="Edit course error">
				<div className="create-course-shell">
					<header className="create-course-header">
						<p className="create-course-eyebrow">Course Authoring</p>
						<h1 className="create-course-title">Unable to load course</h1>
						<p className="create-course-subtitle">{loadError}</p>
					</header>
				</div>
			</section>
		);
	}

	return (
		<section
			className="create-course-page"
			aria-label={isEditMode ? 'Edit course page' : 'Create course page'}
		>
			<div className="create-course-shell">
				{/* Page heading and short explanation for the authoring screen. */}
				<header className="create-course-header">
					<p className="create-course-eyebrow">Course Authoring</p>
					<h1 className="create-course-title">
						{isEditMode ? 'Edit Course' : 'Create a New Course'}
					</h1>
					<p className="create-course-subtitle">
						{isEditMode
							? 'Update your course details, lessons, sections, and exercises.'
							: 'Add course details, lesson details, sections, and exercises.'}
					</p>
				</header>

				<form className="create-course-form" onSubmit={handleSubmit}>
					{/* Top-level course metadata fields. */}
					<div className="create-course-field-group">
						<label className="create-course-label" htmlFor="course-title">
							Course Title
						</label>
						<input
							id="course-title"
							name="title"
							type="text"
							className={`create-course-input${getFieldError('course.title') ? ' create-course-input-error' : ''}`}
							aria-invalid={Boolean(getFieldError('course.title'))}
							value={formData.title}
							onChange={handleChange}
							placeholder="Enter a course title"
							required
						/>
						{getFieldError('course.title') ? <p className="create-course-field-error">{getFieldError('course.title')}</p> : null}
					</div>

					<div className="create-course-field-group">
						<label className="create-course-label" htmlFor="course-description">
							Description
						</label>
						<textarea
							id="course-description"
							name="description"
							className="create-course-textarea"
							rows="5"
							value={formData.description}
							onChange={handleChange}
							placeholder="Write a short overview for this course"
						/>
						<p className="create-course-helper-text">Keep it short and clear so students know what they will learn.</p>
					</div>

					<div className="create-course-form-row">
						<div className="create-course-field-group">
							<label className="create-course-label" htmlFor="course-difficulty">
								Difficulty
							</label>
							<select
								id="course-difficulty"
								name="difficulty"
								className={`create-course-select${getFieldError('course.difficulty') ? ' create-course-input-error' : ''}`}
								aria-invalid={Boolean(getFieldError('course.difficulty'))}
								value={formData.difficulty}
								onChange={handleChange}
								required
							>
								<option value="" disabled>
									Select difficulty
								</option>
								<option value="beginner">Beginner</option>
								<option value="intermediate">Intermediate</option>
								<option value="advanced">Advanced</option>
							</select>
							{getFieldError('course.difficulty') ? (
								<p className="create-course-field-error">{getFieldError('course.difficulty')}</p>
							) : null}
						</div>
					</div>

					{/* Lesson authoring area. Each lesson can contain nested sections and exercises. */}
					<section className="create-course-lessons" aria-label="Course lessons">
						<div className="create-course-section-heading">
							<div>
								<p className="create-course-eyebrow">Lessons</p>
								<h2 className="create-course-section-title">Add Lesson Details</h2>
								{getFieldError('course.lessons') ? (
									<p className="create-course-field-error">{getFieldError('course.lessons')}</p>
								) : null}
							</div>
							<button
								type="button"
								className="create-course-secondary-btn"
								onClick={handleAddLesson}
							>
								Add Lesson
							</button>
						</div>

						{formData.lessons.map((lesson, index) => {
							const previewLesson = buildPreviewLesson(lesson, index);
							const isPreviewOpen = Boolean(openLessonPreviews[index]);

							return (
								<div key={`lesson-${index}`} className="create-course-lesson-card">
									<div className="create-course-lesson-header">
										<h2 className="create-course-lesson-title">Lesson {index + 1}</h2>
										<div className="create-course-lesson-actions">
											<button
												type="button"
												className="create-course-secondary-btn"
												onClick={() => toggleLessonPreview(index)}
											>
												{isPreviewOpen ? 'Hide Preview' : 'Preview Lesson'}
											</button>
											<button
												type="button"
												className="create-course-remove-btn"
												onClick={() => handleRemoveLesson(index)}
											>
												Remove
											</button>
										</div>
									</div>

								<div className="create-course-field-group">
									<label className="create-course-label" htmlFor={`lesson-title-${index}`}>
										Lesson Title
									</label>
									<input
										id={`lesson-title-${index}`}
										name="title"
										type="text"
										className={`create-course-input${getFieldError(`lesson.${index}.title`) ? ' create-course-input-error' : ''}`}
										aria-invalid={Boolean(getFieldError(`lesson.${index}.title`))}
										value={lesson.title}
										onChange={(event) => handleLessonChange(index, event)}
										placeholder="Enter a lesson title"
									/>
									{getFieldError(`lesson.${index}.title`) ? (
										<p className="create-course-field-error">{getFieldError(`lesson.${index}.title`)}</p>
									) : null}
								</div>

								<div className="create-course-field-group">
									<label className="create-course-label" htmlFor={`lesson-description-${index}`}>
										Lesson Description
									</label>
									<textarea
										id={`lesson-description-${index}`}
										name="description"
										className="create-course-textarea"
										rows="4"
										value={lesson.description}
										onChange={(event) => handleLessonChange(index, event)}
										placeholder="Write a short summary for this lesson"
									/>
									<p className="create-course-helper-text">Use 1 to 2 sentences to explain the lesson focus.</p>
								</div>
								
								{renderLessonPreview(previewLesson, index, isPreviewOpen)}

								<section className="create-course-sections" aria-label={`Sections for lesson ${index + 1}`}>
									<div className="create-course-section-heading">
										<div>
											<p className="create-course-eyebrow">Sections</p>
											<h4 className="create-course-section-title">Add Lesson Sections</h4>
										</div>
										<button
											type="button"
											className="create-course-secondary-btn"
											onClick={() => handleAddSection(index)}
										>
											Add Section
										</button>
									</div>

									{lesson.sections.map((section, sectionIndex) => (
										<div key={`lesson-${index}-section-${sectionIndex}`} className="create-course-section-card">
											<div className="create-course-lesson-header">
												<h4 className="create-course-lesson-title">Section {sectionIndex + 1}</h4>
												<button
													type="button"
													className="create-course-remove-btn"
													onClick={() => handleRemoveSection(index, sectionIndex)}
												>
													Remove
												</button>
											</div>

											<div className="create-course-field-group">
												<label className="create-course-label" htmlFor={`section-heading-${index}-${sectionIndex}`}>
													Heading
												</label>
												<input
													id={`section-heading-${index}-${sectionIndex}`}
													name="heading"
													type="text"
													className="create-course-input"
													value={section.heading}
													onChange={(event) => handleSectionChange(index, sectionIndex, event)}
													placeholder="Section heading"
												/>
											</div>

											<div className="create-course-field-group">
												<label className="create-course-label" htmlFor={`section-image-${index}-${sectionIndex}`}>
													Image URL
												</label>
												<input
													id={`section-image-${index}-${sectionIndex}`}
													name="image"
													type="text"
													className={`create-course-input${getFieldError(`section.${index}.${sectionIndex}.image`) ? ' create-course-input-error' : ''}`}
													aria-invalid={Boolean(getFieldError(`section.${index}.${sectionIndex}.image`))}
													value={section.image}
													onChange={(event) => handleSectionChange(index, sectionIndex, event)}
													placeholder="Optional image URL"
												/>
												<p className="create-course-helper-text">Optional. Paste a full image URL starting with `http://` or `https://`.</p>
												{getFieldError(`section.${index}.${sectionIndex}.image`) ? (
													<p className="create-course-field-error">{getFieldError(`section.${index}.${sectionIndex}.image`)}</p>
												) : null}
											</div>

											<div className="create-course-field-group">
												<label className="create-course-label" htmlFor={`section-paragraphs-${index}-${sectionIndex}`}>
													Paragraphs
												</label>
												<textarea
													id={`section-paragraphs-${index}-${sectionIndex}`}
													name="paragraphs"
													className="create-course-textarea"
													rows="4"
													value={section.paragraphs}
													onChange={(event) => handleSectionChange(index, sectionIndex, event)}
													placeholder="One paragraph per line"
												/>
												<p className="create-course-helper-text">Write one paragraph per line. Empty lines are ignored.</p>
											</div>

											<div className="create-course-field-group">
												<label className="create-course-label" htmlFor={`section-list-${index}-${sectionIndex}`}>
													List Items
												</label>
												<textarea
													id={`section-list-${index}-${sectionIndex}`}
													name="list"
													className="create-course-textarea"
													rows="4"
													value={section.list}
													onChange={(event) => handleSectionChange(index, sectionIndex, event)}
													placeholder="One bullet item per line"
												/>
												<p className="create-course-helper-text">Enter one bullet item per line. No dashes needed.</p>
											</div>
										</div>
									))}
								</section>

								<section className="create-course-exercises" aria-label={`Exercises for lesson ${index + 1}`}>
									<div className="create-course-section-heading">
										<div>
											<p className="create-course-eyebrow">Exercises</p>
											<h4 className="create-course-section-title">Add Lesson Exercises</h4>
										</div>
										<button
											type="button"
											className="create-course-secondary-btn"
											onClick={() => handleAddExercise(index)}
										>
											Add Exercise
										</button>
									</div>

									{lesson.exercises.map((exercise, exerciseIndex) => (
										<div key={`lesson-${index}-exercise-${exerciseIndex}`} className="create-course-section-card">
											<div className="create-course-lesson-header">
												<h4 className="create-course-lesson-title">Exercise {exerciseIndex + 1}</h4>
												<button
													type="button"
													className="create-course-remove-btn"
													onClick={() => handleRemoveExercise(index, exerciseIndex)}
												>
													Remove
												</button>
											</div>

											<div className="create-course-field-group">
												<label className="create-course-label" htmlFor={`exercise-title-${index}-${exerciseIndex}`}>
													Exercise Title
												</label>
												<input
													id={`exercise-title-${index}-${exerciseIndex}`}
													name="title"
													type="text"
													className={`create-course-input${getFieldError(`exercise.${index}.${exerciseIndex}.title`) ? ' create-course-input-error' : ''}`}
													aria-invalid={Boolean(getFieldError(`exercise.${index}.${exerciseIndex}.title`))}
													value={exercise.title}
													onChange={(event) => handleExerciseChange(index, exerciseIndex, event)}
													placeholder="Enter an exercise title"
												/>
												{getFieldError(`exercise.${index}.${exerciseIndex}.title`) ? (
													<p className="create-course-field-error">{getFieldError(`exercise.${index}.${exerciseIndex}.title`)}</p>
												) : null}
											</div>

											<div className="create-course-form-row">
												<div className="create-course-field-group">
													<label className="create-course-label" htmlFor={`exercise-type-${index}-${exerciseIndex}`}>
														Type
													</label>
													<select
														id={`exercise-type-${index}-${exerciseIndex}`}
														name="type"
														className={`create-course-select${getFieldError(`exercise.${index}.${exerciseIndex}.type`) ? ' create-course-input-error' : ''}`}
														aria-invalid={Boolean(getFieldError(`exercise.${index}.${exerciseIndex}.type`))}
														value={exercise.type}
														onChange={(event) => handleExerciseChange(index, exerciseIndex, event)}
													>
														<option value="multiple-choice">Multiple Choice</option>
														<option value="true-false">True / False</option>
														<option value="short-answer">Short Answer</option>
													</select>
													{getFieldError(`exercise.${index}.${exerciseIndex}.type`) ? (
														<p className="create-course-field-error">{getFieldError(`exercise.${index}.${exerciseIndex}.type`)}</p>
													) : null}
												</div>

												<div className="create-course-field-group">
													<label className="create-course-label" htmlFor={`exercise-answer-${index}-${exerciseIndex}`}>
														Correct Answer
													</label>
													{exercise.type === 'true-false' ? (
														<>
															<select
																id={`exercise-answer-${index}-${exerciseIndex}`}
																name="correctAnswer"
																className={`create-course-select${getFieldError(`exercise.${index}.${exerciseIndex}.correctAnswer`) ? ' create-course-input-error' : ''}`}
																aria-invalid={Boolean(getFieldError(`exercise.${index}.${exerciseIndex}.correctAnswer`))}
																value={exercise.correctAnswer}
																onChange={(event) => handleExerciseChange(index, exerciseIndex, event)}
															>
																<option value="" disabled>Select correct answer</option>
																<option value="true">True</option>
																<option value="false">False</option>
															</select>
															{getFieldError(`exercise.${index}.${exerciseIndex}.correctAnswer`) ? (
																<p className="create-course-field-error">{getFieldError(`exercise.${index}.${exerciseIndex}.correctAnswer`)}</p>
															) : null}
														</>
													) : exercise.type === 'short-answer' ? (
														<>
															<input
																id={`exercise-answer-${index}-${exerciseIndex}`}
																name="correctAnswer"
																type="text"
																className={`create-course-input${getFieldError(`exercise.${index}.${exerciseIndex}.correctAnswer`) ? ' create-course-input-error' : ''}`}
																aria-invalid={Boolean(getFieldError(`exercise.${index}.${exerciseIndex}.correctAnswer`))}
																value={exercise.correctAnswer}
																onChange={(event) => handleExerciseChange(index, exerciseIndex, event)}
																placeholder="Enter expected short answer"
															/>
															<p className="create-course-helper-text">Short answers are compared case-insensitively.</p>
															{getFieldError(`exercise.${index}.${exerciseIndex}.correctAnswer`) ? (
																<p className="create-course-field-error">{getFieldError(`exercise.${index}.${exerciseIndex}.correctAnswer`)}</p>
															) : null}
														</>
													) : (
														<>
															<input
																id={`exercise-answer-${index}-${exerciseIndex}`}
																name="correctAnswer"
																type="text"
																className={`create-course-input${getFieldError(`exercise.${index}.${exerciseIndex}.correctAnswer`) ? ' create-course-input-error' : ''}`}
																aria-invalid={Boolean(getFieldError(`exercise.${index}.${exerciseIndex}.correctAnswer`))}
																value={exercise.correctAnswer}
																onChange={(event) => handleExerciseChange(index, exerciseIndex, event)}
																placeholder="Must match one option value"
															/>
															{getFieldError(`exercise.${index}.${exerciseIndex}.correctAnswer`) ? (
																<p className="create-course-field-error">{getFieldError(`exercise.${index}.${exerciseIndex}.correctAnswer`)}</p>
															) : null}
														</>
													)}
												</div>
											</div>

											<div className="create-course-field-group">
												<label className="create-course-label" htmlFor={`exercise-legend-${index}-${exerciseIndex}`}>
													Legend / Prompt
												</label>
												<textarea
													id={`exercise-legend-${index}-${exerciseIndex}`}
													name="legend"
													className="create-course-textarea"
													rows="4"
													value={exercise.legend}
													onChange={(event) => handleExerciseChange(index, exerciseIndex, event)}
													placeholder="Question text or chart instructions"
												/>
												<p className="create-course-helper-text">This is the prompt students will read before answering.</p>
											</div>

											{exercise.type === 'multiple-choice' && (
												<div className="create-course-field-group">
												<label className="create-course-label" htmlFor={`exercise-options-${index}-${exerciseIndex}`}>
													Options
												</label>
												<textarea
													id={`exercise-options-${index}-${exerciseIndex}`}
													name="options"
													className={`create-course-textarea${getFieldError(`exercise.${index}.${exerciseIndex}.options`) ? ' create-course-input-error' : ''}`}
													aria-invalid={Boolean(getFieldError(`exercise.${index}.${exerciseIndex}.options`))}
													rows="4"
													value={exercise.options}
													onChange={(event) => handleExerciseChange(index, exerciseIndex, event)}
													placeholder={'One option per line. Use value | label, or just value.'}
												/>
												<p className="create-course-helper-text">Example: `A | Bullish breakout` or just `A` on its own line.</p>
												{getFieldError(`exercise.${index}.${exerciseIndex}.options`) ? (
													<p className="create-course-field-error">{getFieldError(`exercise.${index}.${exerciseIndex}.options`)}</p>
												) : null}
												</div>
											)}

											<div className="create-course-field-group">
												<label className="create-course-label" htmlFor={`exercise-data-${index}-${exerciseIndex}`}>
													Candlestick Data
												</label>
												<textarea
													id={`exercise-data-${index}-${exerciseIndex}`}
													name="data"
													className={`create-course-textarea${getFieldError(`exercise.${index}.${exerciseIndex}.data`) ? ' create-course-input-error' : ''}`}
													aria-invalid={Boolean(getFieldError(`exercise.${index}.${exerciseIndex}.data`))}
													rows="5"
													value={exercise.data}
													onChange={(event) => handleExerciseChange(index, exerciseIndex, event)}
													placeholder={'One row per line: time, open, high, low, close'}
												/>
												<p className="create-course-helper-text">Example: `2024-01-01, 100, 105, 98, 104`.</p>
												{getFieldError(`exercise.${index}.${exerciseIndex}.data`) ? (
													<p className="create-course-field-error">{getFieldError(`exercise.${index}.${exerciseIndex}.data`)}</p>
												) : null}
											</div>
										</div>
									))}
								</section>
							</div>
						);
					})}
					</section>

					{/* Form-level error summary shown when validation or submission fails. */}
					{submitError ? (
						<p className="create-course-error" role="alert">
							{submitError}
						</p>
					) : null}

					{/* Final submit action for the entire authoring flow. */}
					<div className="create-course-actions">
						<button type="submit" className="create-course-primary-btn" disabled={isSubmitting}>
							{isSubmitting
								? isEditMode
									? 'Saving Changes...'
									: 'Creating Course...'
								: isEditMode
									? 'Save Changes'
									: 'Create Course'}
						</button>
					</div>
				</form>
			</div>
		</section>
	);
}

export default CreateCourse;
