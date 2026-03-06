import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../auth/useAuth';
import './CreateCourse.css';

function createEmptyLesson() {
	return {
		title: '',
		description: '',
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
				}))
				.filter((lesson) => lesson.title || lesson.description);

			const invalidLesson = normalizedLessons.find((lesson) => !lesson.title);
			if (invalidLesson) {
				throw new Error('Each lesson must have a title before you submit the course.');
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
