import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../auth/useAuth';
import './CreateCourse.css';

function createEmptySection() {
	return {
		heading: '',
		image: '',
		paragraphs: '',
		list: '',
	};
}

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

function createEmptyLesson() {
	return {
		title: '',
		description: '',
		sections: [createEmptySection()],
		exercises: [createEmptyExercise()],
	};
}

function createInitialForm() {
	return {
		title: '',
		description: '',
		difficulty: '',
		lessons: [createEmptyLesson()],
	};
}

function hasSectionContent(section) {
	return Boolean(
		section.heading.trim() ||
		section.image.trim() ||
		section.paragraphs.trim() ||
		section.list.trim()
	);
}

function hasExerciseContent(exercise) {
	return Boolean(
		exercise.title.trim() ||
		exercise.legend.trim() ||
		exercise.correctAnswer.trim() ||
		exercise.options.trim() ||
		exercise.data.trim()
	);
}

function hasLessonContent(lesson) {
	return Boolean(
		lesson.title.trim() ||
		lesson.description.trim() ||
		lesson.sections.some(hasSectionContent) ||
		lesson.exercises.some(hasExerciseContent)
	);
}

function isValidHttpUrl(value) {
	try {
		const url = new URL(value);
		return url.protocol === 'http:' || url.protocol === 'https:';
	} catch {
		return false;
	}
}

function parseOptionLines(rawOptions) {
	const invalidLineNumbers = [];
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

			return { value, label };
		})
		.filter(Boolean);

	return { options, invalidLineNumbers };
}

function parseDataLines(rawData) {
	const invalidLineNumbers = [];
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
				!Number.isFinite(row.open) ||
				!Number.isFinite(row.high) ||
				!Number.isFinite(row.low) ||
				!Number.isFinite(row.close)
			) {
				invalidLineNumbers.push(lineNumber);
				return null;
			}

			return row;
		})
		.filter(Boolean);

	return { data, invalidLineNumbers };
}

function validateCreateCourseForm(formData) {
	const errors = {};

	if (!formData.title.trim()) {
		errors['course.title'] = 'Course title is required.';
	}

	if (!formData.difficulty.trim()) {
		errors['course.difficulty'] = 'Select a difficulty.';
	}

	const normalizedLessons = formData.lessons
		.map((lesson, lessonIndex) => {
			const lessonHasContent = hasLessonContent(lesson);
			const title = lesson.title.trim();
			const description = lesson.description.trim();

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
					const exerciseHasContent = hasExerciseContent(exercise);
					const title = exercise.title.trim();
					const type = exercise.type.trim();
					const legend = exercise.legend.trim();
					const correctAnswer = exercise.correctAnswer.trim();
					const { options, invalidLineNumbers: invalidOptionLines } = parseOptionLines(exercise.options);
					const { data, invalidLineNumbers: invalidDataLines } = parseDataLines(exercise.data);

					if (exerciseHasContent && !title) {
						errors[`exercise.${lessonIndex}.${exerciseIndex}.title`] = 'Exercise title is required.';
					}

					if (exerciseHasContent && !type) {
						errors[`exercise.${lessonIndex}.${exerciseIndex}.type`] = 'Exercise type is required.';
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

					if (exerciseHasContent && type.toLowerCase() === 'multiple-choice') {
						if (options.length < 2) {
							errors[`exercise.${lessonIndex}.${exerciseIndex}.options`] = 'Multiple-choice exercises need at least 2 valid options.';
						}

						if (correctAnswer && !options.some((option) => option.value === correctAnswer)) {
							errors[`exercise.${lessonIndex}.${exerciseIndex}.correctAnswer`] = 'Correct answer must match one option value exactly.';
						}
					}

					return { title, type, legend, correctAnswer, options, data };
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

	return {
		errors,
		normalizedLessons,
	};
}

function CreateCourse() {
	const navigate = useNavigate();
	const { session } = useAuth();
	const [formData, setFormData] = useState(createInitialForm);
	const [isSubmitting, setIsSubmitting] = useState(false);
	const [submitError, setSubmitError] = useState('');
	const [validationErrors, setValidationErrors] = useState({});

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

	function getFieldError(path) {
		return validationErrors[path] || '';
	}

	function handleChange(event) {
		const { name, value } = event.target;
		setSubmitError('');
		clearValidationError(`course.${name}`);
		setFormData((current) => ({
			...current,
			[name]: value,
		}));
	}

	function handleLessonChange(index, event) {
		const { name, value } = event.target;
		setSubmitError('');
		clearValidationError(`lesson.${index}.${name}`);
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

	function handleAddLesson() {
		setSubmitError('');
		setValidationErrors({});
		setFormData((current) => ({
			...current,
			lessons: [...current.lessons, createEmptyLesson()],
		}));
	}

	function handleExerciseChange(lessonIndex, exerciseIndex, event) {
		const { name, value } = event.target;
		setSubmitError('');
		clearValidationError(`exercise.${lessonIndex}.${exerciseIndex}.${name}`);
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

	function handleSectionChange(lessonIndex, sectionIndex, event) {
		const { name, value } = event.target;
		setSubmitError('');
		clearValidationError(`section.${lessonIndex}.${sectionIndex}.${name}`);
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

	function handleRemoveLesson(index) {
		setSubmitError('');
		setValidationErrors({});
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

	async function handleSubmit(event) {
		event.preventDefault();
		if (isSubmitting) return;

		if (!session?.access_token) {
			setSubmitError('You must be logged in to create a course.');
			return;
		}

		setIsSubmitting(true);
		setSubmitError('');

		try {
			const { errors, normalizedLessons } = validateCreateCourseForm(formData);
			if (Object.keys(errors).length > 0) {
				setValidationErrors(errors);
				setSubmitError('Please fix the highlighted fields and try again.');
				return;
			}

			setValidationErrors({});

			const response = await fetch('/api/create-course/courses', {
				method: 'POST',
				headers: {
					'Content-Type': 'application/json',
					Authorization: `Bearer ${session.access_token}`,
				},
				body: JSON.stringify({
					title: formData.title,
					description: formData.description,
					difficulty: formData.difficulty || 'beginner',
				}),
			});

			const payload = await response.json().catch(() => ({}));

			if (!response.ok) {
				throw new Error(payload.error || 'Failed to create course.');
			}

			for (const [index, lesson] of normalizedLessons.entries()) {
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
			setSubmitError(error.message || 'Failed to create course.');
		} finally {
			setIsSubmitting(false);
		}
	}

	return (
		<section className="create-course-page" aria-label="Create course page">
			<div className="create-course-shell">
				<header className="create-course-header">
					<p className="create-course-eyebrow">Course Authoring</p>
					<h1 className="create-course-title">Create a New Course</h1>
					<p className="create-course-subtitle">
						Create the course details and add its first lessons here. Sections and exercises can come next.
					</p>
				</header>

				<form className="create-course-form" onSubmit={handleSubmit}>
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

					<section className="create-course-lessons" aria-label="Course lessons">
						<div className="create-course-section-heading">
							<div>
								<p className="create-course-eyebrow">Lessons</p>
								<h2 className="create-course-section-title">Add Lesson Details</h2>
							</div>
							<button
								type="button"
								className="create-course-secondary-btn"
								onClick={handleAddLesson}
							>
								Add Lesson
							</button>
						</div>

						{formData.lessons.map((lesson, index) => (
							<div key={`lesson-${index}`} className="create-course-lesson-card">
								<div className="create-course-lesson-header">
									<h3 className="create-course-lesson-title">Lesson {index + 1}</h3>
									<button
										type="button"
										className="create-course-remove-btn"
										onClick={() => handleRemoveLesson(index)}
									>
										Remove
									</button>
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
								</div>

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
													</select>
													{getFieldError(`exercise.${index}.${exerciseIndex}.type`) ? (
														<p className="create-course-field-error">{getFieldError(`exercise.${index}.${exerciseIndex}.type`)}</p>
													) : null}
												</div>

												<div className="create-course-field-group">
													<label className="create-course-label" htmlFor={`exercise-answer-${index}-${exerciseIndex}`}>
														Correct Answer
													</label>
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
											</div>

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
												{getFieldError(`exercise.${index}.${exerciseIndex}.options`) ? (
													<p className="create-course-field-error">{getFieldError(`exercise.${index}.${exerciseIndex}.options`)}</p>
												) : null}
											</div>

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
												{getFieldError(`exercise.${index}.${exerciseIndex}.data`) ? (
													<p className="create-course-field-error">{getFieldError(`exercise.${index}.${exerciseIndex}.data`)}</p>
												) : null}
											</div>
										</div>
									))}
								</section>
							</div>
						))}
					</section>

					{submitError ? (
						<p className="create-course-error" role="alert">
							{submitError}
						</p>
					) : null}

					<div className="create-course-actions">
						<button type="submit" className="create-course-primary-btn" disabled={isSubmitting}>
							{isSubmitting ? 'Creating Course...' : 'Create Course'}
						</button>
					</div>
				</form>
			</div>
		</section>
	);
}

export default CreateCourse;
