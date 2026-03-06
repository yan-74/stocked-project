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

function CreateCourse() {
	const navigate = useNavigate();
	const { session } = useAuth();
	const [formData, setFormData] = useState(createInitialForm);
	const [isSubmitting, setIsSubmitting] = useState(false);
	const [submitError, setSubmitError] = useState('');

	function handleChange(event) {
		const { name, value } = event.target;
		setFormData((current) => ({
			...current,
			[name]: value,
		}));
	}

	function handleLessonChange(index, event) {
		const { name, value } = event.target;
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
		setFormData((current) => ({
			...current,
			lessons: [...current.lessons, createEmptyLesson()],
		}));
	}

	function handleExerciseChange(lessonIndex, exerciseIndex, event) {
		const { name, value } = event.target;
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
			const normalizedLessons = formData.lessons
				.map((lesson) => ({
					title: lesson.title.trim(),
					description: lesson.description.trim(),
					sections: lesson.sections
						.map((section) => ({
							heading: section.heading.trim(),
							image: section.image.trim(),
							paragraphs: section.paragraphs
								.split('\n')
								.map((paragraph) => paragraph.trim())
								.filter(Boolean),
							list: section.list
								.split('\n')
								.map((item) => item.trim())
								.filter(Boolean),
						}))
						.filter(
							(section) =>
								section.heading ||
								section.image ||
								section.paragraphs.length > 0 ||
								section.list.length > 0
						),
					exercises: lesson.exercises
						.map((exercise) => {
							const optionRows = exercise.options
								.split('\n')
								.map((line) => line.trim())
								.filter(Boolean)
								.map((line) => {
									const [rawValue, ...rawLabelParts] = line.split('|');
									const value = rawValue?.trim() ?? '';
									const joinedLabel = rawLabelParts.join('|').trim();
									return {
										value,
										label: joinedLabel || value,
									};
								});

							const dataRows = exercise.data
								.split('\n')
								.map((line) => line.trim())
								.filter(Boolean)
								.map((line) => {
									const [time = '', open = '', high = '', low = '', close = ''] = line
										.split(',')
										.map((part) => part.trim());

									return {
										time,
										open: Number(open),
										high: Number(high),
										low: Number(low),
										close: Number(close),
									};
								})
								.filter(
									(row) =>
										row.time &&
										Number.isFinite(row.open) &&
										Number.isFinite(row.high) &&
										Number.isFinite(row.low) &&
										Number.isFinite(row.close)
								);

							return {
								title: exercise.title.trim(),
								type: exercise.type.trim(),
								legend: exercise.legend.trim(),
								correctAnswer: exercise.correctAnswer.trim(),
								options: optionRows,
								data: dataRows,
							};
						})
						.filter(
							(exercise) =>
								exercise.title ||
								exercise.legend ||
								exercise.correctAnswer ||
								exercise.options.length > 0 ||
								exercise.data.length > 0
						),
				}))
				.filter((lesson) => lesson.title || lesson.description);

			const invalidLesson = normalizedLessons.find((lesson) => !lesson.title);
			if (invalidLesson) {
				throw new Error('Each lesson must have a title before you submit the course.');
			}

			const invalidExercise = normalizedLessons
				.flatMap((lesson) => lesson.exercises)
				.find((exercise) => !exercise.title || !exercise.type || !exercise.correctAnswer);
			if (invalidExercise) {
				throw new Error('Each exercise must include a title, type, and correct answer before you submit the course.');
			}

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
							className="create-course-input"
							value={formData.title}
							onChange={handleChange}
							placeholder="Enter a course title"
							required
						/>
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
								className="create-course-select"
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
										className="create-course-input"
										value={lesson.title}
										onChange={(event) => handleLessonChange(index, event)}
										placeholder="Enter a lesson title"
									/>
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
													className="create-course-input"
													value={section.image}
													onChange={(event) => handleSectionChange(index, sectionIndex, event)}
													placeholder="Optional image URL"
												/>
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
													className="create-course-input"
													value={exercise.title}
													onChange={(event) => handleExerciseChange(index, exerciseIndex, event)}
													placeholder="Enter an exercise title"
												/>
											</div>

											<div className="create-course-form-row">
												<div className="create-course-field-group">
													<label className="create-course-label" htmlFor={`exercise-type-${index}-${exerciseIndex}`}>
														Type
													</label>
													<select
														id={`exercise-type-${index}-${exerciseIndex}`}
														name="type"
														className="create-course-select"
														value={exercise.type}
														onChange={(event) => handleExerciseChange(index, exerciseIndex, event)}
													>
														<option value="multiple-choice">Multiple Choice</option>
													</select>
												</div>

												<div className="create-course-field-group">
													<label className="create-course-label" htmlFor={`exercise-answer-${index}-${exerciseIndex}`}>
														Correct Answer
													</label>
													<input
														id={`exercise-answer-${index}-${exerciseIndex}`}
														name="correctAnswer"
														type="text"
														className="create-course-input"
														value={exercise.correctAnswer}
														onChange={(event) => handleExerciseChange(index, exerciseIndex, event)}
														placeholder="Must match one option value"
													/>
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
													className="create-course-textarea"
													rows="4"
													value={exercise.options}
													onChange={(event) => handleExerciseChange(index, exerciseIndex, event)}
													placeholder={'One option per line. Use value | label, or just value.'}
												/>
											</div>

											<div className="create-course-field-group">
												<label className="create-course-label" htmlFor={`exercise-data-${index}-${exerciseIndex}`}>
													Candlestick Data
												</label>
												<textarea
													id={`exercise-data-${index}-${exerciseIndex}`}
													name="data"
													className="create-course-textarea"
													rows="5"
													value={exercise.data}
													onChange={(event) => handleExerciseChange(index, exerciseIndex, event)}
													placeholder={'One row per line: time, open, high, low, close'}
												/>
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
